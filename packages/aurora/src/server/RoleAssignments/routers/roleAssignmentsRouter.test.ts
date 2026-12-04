import { describe, expect, it, vi } from "vitest"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import type { AuroraPortalContext } from "@/server/context"
import { auroraRouter, createCallerFactory } from "@/server/trpc"
import { roleAssignmentsRouter } from "./roleAssignmentsRouter"

const factory = createCallerFactory(auroraRouter(roleAssignmentsRouter))
const grant = (id: string) => ({
  user: { id, name: id },
  role: { id: "reader", name: "Reader" },
  scope: { project: { id: "p" } },
  links: { assignment: `https://identity.test/v3/projects/p/users/${id}/roles/reader` },
})
const response = (data: unknown) => ({ ok: true, status: 200, json: async () => data })

function setup(
  handler: (url: URL, options?: { signal?: AbortSignal }) => unknown = () =>
    response({ role_assignments: [grant("alice")], links: { next: null } })
) {
  const get = vi.fn(async (url: string, options?: { signal?: AbortSignal }) => handler(new URL(url), options))
  const session = {
    service: vi.fn(() => ({ get, getEndpoint: () => "https://identity.test/v3" })),
    getToken: () => ({ tokenData: { project: { id: "p", domain: { id: "d" } } } }),
  }
  const context = {
    validateSession: () => true,
    rescopeSession: vi.fn(async () => session),
    openstack: session,
    signal: new AbortController().signal,
  } as unknown as AuroraPortalContext
  return { caller: factory(context), get, context }
}

describe("read-only role assignment router", () => {
  it.each([null, "d"])("reads role definitions applicable to the selected project (%s)", async (domainId) => {
    const role = { id: "admin-id", name: "admin", description: "Deployment administrator", domain_id: domainId }
    const { caller, get } = setup(() => response({ role, links: { self: "https://evil.test/role" } }))
    expect(await caller.getRoleDetails({ project_id: "p", role_id: "admin-id" })).toEqual(role)
    expect(get).toHaveBeenCalledTimes(1)
    expect(get.mock.calls[0][0]).toBe("https://identity.test/v3/roles/admin-id")
    expect(get.mock.calls[0][1]?.signal).toBeDefined()
  })
  it("rejects role definitions outside the selected project domain", async () => {
    const { caller } = setup(() => response({ role: { id: "role", name: "Private role", domain_id: "other" } }))
    await expect(caller.getRoleDetails({ project_id: "p", role_id: "role" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
  })
  it.each(["../admin", "x/y", "x?scope=system", "x#other"])(
    "rejects unsafe role IDs before reading: %s",
    async (roleId) => {
      const { caller, get } = setup()
      await expect(caller.getRoleDetails({ project_id: "p", role_id: roleId })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      })
      expect(get).not.toHaveBeenCalled()
    }
  )
  it("rejects a role-show response for a different role", async () => {
    const { caller } = setup(() => response({ role: { id: "different", name: "admin" } }))
    await expect(caller.getRoleDetails({ project_id: "p", role_id: "role" })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    })
  })
  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [503, "INTERNAL_SERVER_ERROR"],
  ])("preserves safe role-show error handling for HTTP %s", async (status, code) => {
    const { caller } = setup(() => {
      throw new SignalOpenstackApiError("Private upstream message", Number(status))
    })
    await expect(caller.getRoleDetails({ project_id: "p", role_id: "role" })).rejects.toMatchObject({
      code,
      message: `Identity read request failed (HTTP ${status}).`,
    })
  })
  it("reads direct/effective assignments with explicit project filters and no directory lookups", async () => {
    const { caller, get } = setup()
    const result = await caller.list({ project_id: "p", dataset: "users" })
    expect(result.rows[0].id).toBe("alice")
    expect(get).toHaveBeenCalledTimes(2)
    const urls = get.mock.calls.map(([url]) => new URL(url))
    expect(
      urls.every(
        (url) =>
          url.pathname === "/v3/role_assignments" &&
          url.searchParams.get("scope.project.id") === "p" &&
          url.searchParams.get("include_names") === "true"
      )
    ).toBe(true)
    expect(urls.some((url) => url.searchParams.has("effective"))).toBe(true)
    expect(get.mock.calls.every(([, options]) => options?.signal)).toBe(true)
  })
  it("follows all pages and reapplies selected scope and mode", async () => {
    const { caller, get } = setup((url) =>
      response({
        role_assignments: [grant(url.searchParams.has("marker") ? "bob" : "alice")],
        links: {
          next: url.searchParams.has("marker")
            ? null
            : "https://identity.test/v3/role_assignments?marker=2&scope.project.id=other&scope.domain.id=foreign",
        },
      })
    )
    const result = await caller.list({ project_id: "p", dataset: "users", search: "BOB" })
    expect(result.totalCount).toBe(1)
    expect(result.rows[0].id).toBe("bob")
    expect(get).toHaveBeenCalledTimes(4)
    for (const [raw] of get.mock.calls) {
      const url = new URL(raw)
      expect(url.searchParams.get("scope.project.id")).toBe("p")
      expect(url.searchParams.has("scope.domain.id")).toBe(false)
    }
  })
  it.each([
    "https://evil.test/v3/role_assignments",
    "https://identity.test/v3/users",
    "https://user:password@identity.test/v3/role_assignments",
  ])("rejects unsafe pagination links: %s", async (next) => {
    const { caller, get } = setup(() => response({ role_assignments: [grant("alice")], links: { next } }))
    await expect(caller.list({ project_id: "p", dataset: "groups" })).rejects.toThrow("unsafe collection link")
    expect(get).toHaveBeenCalledTimes(1)
  })
  it("marks looping, missing-link and truncated collections incomplete", async () => {
    for (const links of [
      undefined,
      { next: null, truncated: true },
      { next: "https://identity.test/v3/role_assignments?scope.project.id=p&include_names=true" },
    ]) {
      const { caller } = setup(() => response({ role_assignments: [grant("alice")], links }))
      const result = await caller.list({ project_id: "p", dataset: "users" })
      expect(result.complete).toBe(false)
      expect(result.totalCount).toBeUndefined()
    }
  })
  it("preserves direct data when effective reads are denied", async () => {
    const { caller } = setup((url) => {
      if (url.searchParams.has("effective")) throw new SignalOpenstackApiError("Forbidden", 403)
      return response({ role_assignments: [grant("alice")], links: { next: null } })
    })
    const result = await caller.list({ project_id: "p", dataset: "users" })
    expect(result.rows[0].roles[0].sources[0].kind).toBe("direct")
    expect(result.issues).toContain("effective-forbidden")
    expect(result.complete).toBe(false)
  })
  it("preserves effective data without fabricating direct sources when direct reads are denied", async () => {
    const { caller } = setup((url) => {
      if (!url.searchParams.has("effective")) throw new SignalOpenstackApiError("Forbidden", 403)
      return response({ role_assignments: [{ ...grant("alice"), links: undefined }], links: { next: null } })
    })
    const result = await caller.list({ project_id: "p", dataset: "users" })
    expect(result.rows[0].roles[0].sources[0].kind).toBe("unknown")
    expect(result.issues).toContain("direct-forbidden")
  })
  it.each([401, 403, 404, 500])("does not turn HTTP %s into an empty result", async (status) => {
    const { caller } = setup(() => {
      throw new SignalOpenstackApiError("Read refused", status)
    })
    await expect(caller.list({ project_id: "p", dataset: "users" })).rejects.toThrow()
  })
  it("does not hide a failed later page or malformed response", async () => {
    const { caller } = setup((url) => {
      if (url.searchParams.has("marker")) throw new Error("Network failed")
      return response({ role_assignments: [grant("alice")], links: { next: "?marker=2" } })
    })
    await expect(caller.list({ project_id: "p", dataset: "groups" })).rejects.toThrow("Network failed")
    await expect(
      setup(() => response({ unexpected: [] })).caller.list({ project_id: "p", dataset: "groups" })
    ).rejects.toThrow("invalid collection")
  })
  it("preserves a safe upstream status instead of a generic OpenStack failure", async () => {
    const { caller } = setup(() => {
      throw new SignalOpenstackApiError("private upstream response", 503)
    })
    await expect(caller.list({ project_id: "p", dataset: "users" })).rejects.toThrow(
      "Identity read request failed (HTTP 503)."
    )
  })
  it("reads Groups independently of effective expansion without a blanket inheritance warning", async () => {
    const { caller, get } = setup(() =>
      response({
        role_assignments: [{ ...grant("alice"), user: undefined, group: { id: "team" } }],
        links: { next: null },
      })
    )
    const result = await caller.list({ project_id: "p", dataset: "groups" })
    expect(get).toHaveBeenCalledTimes(1)
    expect(result.rows[0].id).toBe("team")
    expect(result.issues).toEqual([])
  })
  it("filters role definitions to global and same-domain roles", async () => {
    const { caller } = setup(() =>
      response({
        roles: [
          { id: "global", domain_id: null },
          { id: "local", domain_id: "d" },
          { id: "foreign", domain_id: "other" },
        ],
        links: { next: null },
      })
    )
    const result = await caller.list({ project_id: "p", dataset: "roles" })
    expect(result.rows.map((row) => row.id)).toEqual(["global", "local"])
  })
  it("rejects unauthenticated and invalid input before resource reads", async () => {
    const { caller, context, get } = setup()
    await expect(caller.list({ project_id: "", dataset: "users" })).rejects.toThrow()
    context.validateSession = () => false
    await expect(factory(context).list({ project_id: "p", dataset: "users" })).rejects.toThrow()
    expect(get).not.toHaveBeenCalled()
  })
  it("rejects assignment records outside the selected project", async () => {
    const { caller } = setup(() =>
      response({
        role_assignments: [{ ...grant("alice"), scope: { project: { id: "foreign" } } }],
        links: { next: null },
      })
    )
    await expect(caller.list({ project_id: "p", dataset: "groups" })).rejects.toThrow("invalid collection")
  })
  it("propagates cancellation", async () => {
    const { caller, context, get } = setup()
    const controller = new AbortController()
    controller.abort()
    context.signal = controller.signal
    await expect(caller.list({ project_id: "p", dataset: "groups" })).rejects.toThrow()
    expect(get).not.toHaveBeenCalled()
  })
  it("exposes queries only", () => {
    expect(
      Object.values(auroraRouter(roleAssignmentsRouter)._def.procedures).every(
        (procedure) => procedure._def.type === "query"
      )
    ).toBe(true)
  })
})

describe("project-bound group details", () => {
  const groupGrant = {
    group: { id: "team", name: "Team" },
    role: { id: "reader", name: "Reader" },
    scope: { project: { id: "p" } },
    links: { assignment: "https://identity.test/v3/projects/p/groups/team/roles/reader" },
  }
  const groupResponse = (url: URL) =>
    url.pathname === "/v3/groups/team"
      ? response({ group: { id: "team", name: "Team", description: "unapproved private metadata" } })
      : response({ role_assignments: [groupGrant], links: { next: null } })

  it("establishes the project relationship before the independent group lookup", async () => {
    const { caller, get } = setup(groupResponse)
    const result = await caller.getGroupDetails({ project_id: "p", group_id: "team" })
    const assignmentUrl = new URL(get.mock.calls[0][0])
    expect(assignmentUrl.searchParams.get("scope.project.id")).toBe("p")
    expect(assignmentUrl.searchParams.get("group.id")).toBe("team")
    expect(assignmentUrl.searchParams.has("effective")).toBe(false)
    expect(new URL(get.mock.calls[1][0]).pathname).toBe("/v3/groups/team")
    expect(result.group).toEqual({ id: "team", name: "Team" })
    expect(result.identityState).toBe("available")
    expect(result.roles[0].sources[0].kind).toBe("direct")
    expect(JSON.stringify(result)).not.toContain("unapproved private metadata")
    expect(JSON.stringify(result)).not.toContain("https://")
  })
  it.each([true, false])(
    "does not read unrelated directory records when collection completeness is %s",
    async (complete) => {
      const { caller, get } = setup(() =>
        response({ role_assignments: [], ...(complete ? { links: { next: null } } : {}) })
      )
      await expect(caller.getGroupDetails({ project_id: "p", group_id: "team" })).rejects.toMatchObject({
        code: complete ? "NOT_FOUND" : "PRECONDITION_FAILED",
      })
      expect(get).toHaveBeenCalledTimes(1)
    }
  )
  it("rejects mismatched project or group assignment records before lookup", async () => {
    for (const assignment of [
      { ...groupGrant, group: { id: "other" } },
      { ...groupGrant, scope: { project: { id: "other" } } },
    ]) {
      const { caller, get } = setup(() => response({ role_assignments: [assignment], links: { next: null } }))
      await expect(caller.getGroupDetails({ project_id: "p", group_id: "team" })).rejects.toThrow("invalid collection")
      expect(get).toHaveBeenCalledTimes(1)
    }
  })
  it("does not treat descendant-only inherited grants as access in their origin project", async () => {
    const { caller, get } = setup(() =>
      response({
        role_assignments: [{ ...groupGrant, scope: { project: { id: "p" }, "OS-INHERIT:inherited_to": "projects" } }],
        links: { next: null },
      })
    )
    await expect(caller.getGroupDetails({ project_id: "p", group_id: "team" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
    expect(get).toHaveBeenCalledTimes(1)
  })
  it.each([
    [403, "forbidden"],
    [404, "missing"],
    [500, "error"],
  ] as const)("keeps role data when the group lookup returns HTTP %s", async (status, state) => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/groups/team") throw new SignalOpenstackApiError("private upstream error", status)
      return groupResponse(url)
    })
    const result = await caller.getGroupDetails({ project_id: "p", group_id: "team" })
    expect(result.identityState).toBe(state)
    expect(result.group.id).toBe("team")
    expect(result.roles).toHaveLength(1)
    expect(JSON.stringify(result)).not.toContain("private upstream error")
  })
  it("does not turn session expiry into missing group metadata", async () => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/groups/team") throw new SignalOpenstackApiError("Expired", 401)
      return groupResponse(url)
    })
    await expect(caller.getGroupDetails({ project_id: "p", group_id: "team" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    })
  })
  it("does not expose a mismatched identity response", async () => {
    const { caller } = setup((url) =>
      url.pathname === "/v3/groups/team"
        ? response({ group: { id: "other", name: "Private Other Group" } })
        : groupResponse(url)
    )
    const result = await caller.getGroupDetails({ project_id: "p", group_id: "team" })
    expect(result.group).toEqual({ id: "team", name: "Team" })
    expect(result.identityState).toBe("error")
  })
  it("marks a truncated direct-role collection without losing an established relationship", async () => {
    const { caller } = setup((url) =>
      url.pathname === "/v3/groups/team"
        ? groupResponse(url)
        : response({ role_assignments: [groupGrant], links: { next: null }, truncated: true })
    )
    const result = await caller.getGroupDetails({ project_id: "p", group_id: "team" })
    expect(result.complete).toBe(false)
    expect(result.roles).toHaveLength(1)
  })
  it.each(["", ".", "..", "a/b", "a?token", "a#fragment", "a\\b"])(
    "rejects invalid group ID %s before reads",
    async (groupId) => {
      const { caller, get } = setup(groupResponse)
      await expect(caller.getGroupDetails({ project_id: "p", group_id: groupId })).rejects.toThrow()
      expect(get).not.toHaveBeenCalled()
    }
  )
})

describe("project-bound user details", () => {
  const responseForUser = (url: URL) =>
    url.pathname === "/v3/users/alice"
      ? response({ user: { id: "alice", name: "Alice", email: "private@example.invalid" } })
      : response({ role_assignments: [grant("alice")], links: { next: null } })
  it("uses direct/effective reads to validate the selected user before identity lookup", async () => {
    const { caller, get } = setup(responseForUser)
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(get).toHaveBeenCalledTimes(3)
    for (const [raw] of get.mock.calls.slice(0, 2)) {
      const url = new URL(raw)
      expect(url.searchParams.get("scope.project.id")).toBe("p")
      expect(url.searchParams.get("user.id")).toBe("alice")
    }
    expect(new URL(get.mock.calls[2][0]).pathname).toBe("/v3/users/alice")
    expect(result.user).toEqual({ id: "alice", name: "Alice" })
    expect(result.roles[0].sources).toHaveLength(1)
    expect(result.complete).toBe(true)
    expect(JSON.stringify(result)).not.toContain("private@example.invalid")
  })
  it("accepts indirect-only users and retains inherited group/implied source IDs", async () => {
    const { caller, get } = setup((url) => {
      if (url.pathname === "/v3/users/alice") return responseForUser(url)
      if (url.pathname === "/v3/roles")
        return response({ roles: [{ id: "member", name: "Member", domain_id: "d" }], links: { next: null } })
      return response({
        role_assignments: url.searchParams.has("effective")
          ? [
              {
                ...grant("alice"),
                scope: { project: { id: "p" }, "OS-INHERIT:inherited_to": "projects" },
                links: {
                  assignment:
                    "https://identity.test/v3/OS-INHERIT/domains/d/groups/team/roles/member/inherited_to_projects",
                  prior_role: "https://identity.test/v3/prior_role/reader/implies/member",
                },
              },
            ]
          : [],
        links: { next: null },
      })
    })
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(result.roles[0].sources[0]).toMatchObject({
      kind: "implied",
      groupId: "team",
      originDomainId: "d",
      priorRoleId: "member",
      priorRoleName: "Member",
      incomplete: true,
      canLinkPriorRole: true,
    })
    expect(get).toHaveBeenCalledTimes(4)
    expect(get.mock.calls.some(([url]) => new URL(url).pathname.includes("/groups/"))).toBe(false)
  })
  it.each([
    ["d", true],
    ["other-domain", false],
    [null, true],
  ] as const)("only links role definitions applicable to the project domain (%s)", async (domainId, linkable) => {
    const { caller, get } = setup((url) => {
      if (url.pathname === "/v3/users/alice") return responseForUser(url)
      if (url.pathname === "/v3/roles")
        return response({ roles: [{ id: "member", name: "Member", domain_id: domainId }], links: { next: null } })
      return response({
        role_assignments: [
          { ...grant("alice"), links: { assignment: "https://identity.test/v3/projects/p/users/alice/roles/member" } },
        ],
        links: { next: null },
      })
    })
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(result.roles[0].sources[0].canLinkPriorRole).toBe(linkable)
    expect(result.roles[0].sources[0].priorRoleName).toBe(linkable ? "Member" : undefined)
    expect(get.mock.calls.filter(([url]) => new URL(url).pathname === "/v3/roles")).toHaveLength(1)
  })
  it.each([403, 404, 500])("keeps prior-role IDs as text when catalog reads return HTTP %s", async (status) => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/users/alice") return responseForUser(url)
      if (url.pathname === "/v3/roles") throw new SignalOpenstackApiError("Private catalog error", status)
      return response({
        role_assignments: [
          { ...grant("alice"), links: { assignment: "https://identity.test/v3/projects/p/users/alice/roles/member" } },
        ],
        links: { next: null },
      })
    })
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(result.user.id).toBe("alice")
    expect(result.roles[0].sources[0].priorRoleId).toBe("member")
    expect(result.roles[0].sources[0].canLinkPriorRole).toBeFalsy()
    expect(result.roles[0].sources[0].priorRoleName).toBeUndefined()
    expect(JSON.stringify(result)).not.toContain("Private catalog error")
  })
  it("does not discard loaded details when optional role-link resolution reaches its deadline", async () => {
    const deadline = new AbortController()
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal)
    try {
      const { caller } = setup((url) => {
        if (url.pathname === "/v3/users/alice") return responseForUser(url)
        if (url.pathname === "/v3/roles") {
          deadline.abort(new Error("Optional lookup deadline"))
          throw deadline.signal.reason
        }
        return response({
          role_assignments: [
            {
              ...grant("alice"),
              links: { assignment: "https://identity.test/v3/projects/p/users/alice/roles/member" },
            },
          ],
          links: { next: null },
        })
      })
      const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
      expect(result.user.id).toBe("alice")
      expect(result.roles[0].sources[0].canLinkPriorRole).toBeFalsy()
    } finally {
      timeout.mockRestore()
    }
  })
  it("still propagates session expiry during optional role-catalog resolution", async () => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/users/alice") return responseForUser(url)
      if (url.pathname === "/v3/roles") throw new SignalOpenstackApiError("Expired", 401)
      return response({
        role_assignments: [
          { ...grant("alice"), links: { assignment: "https://identity.test/v3/projects/p/users/alice/roles/member" } },
        ],
        links: { next: null },
      })
    })
    await expect(caller.getUserDetails({ project_id: "p", user_id: "alice" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    })
  })
  it.each([true, false])("never looks up an unrelated user when collection completeness is %s", async (complete) => {
    const { caller, get } = setup(() =>
      response({ role_assignments: [], ...(complete ? { links: { next: null } } : {}) })
    )
    await expect(caller.getUserDetails({ project_id: "p", user_id: "alice" })).rejects.toMatchObject({
      code: complete ? "NOT_FOUND" : "PRECONDITION_FAILED",
    })
    expect(get).toHaveBeenCalledTimes(2)
  })
  it("rejects other principals/projects before directory access", async () => {
    for (const assignment of [grant("other"), { ...grant("alice"), scope: { project: { id: "other" } } }]) {
      const { caller, get } = setup(() => response({ role_assignments: [assignment], links: { next: null } }))
      await expect(caller.getUserDetails({ project_id: "p", user_id: "alice" })).rejects.toThrow("invalid collection")
      expect(get).toHaveBeenCalledTimes(2)
    }
  })
  it.each(["direct", "effective"] as const)("keeps allowed role data when the %s read is denied", async (denied) => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/users/alice") return responseForUser(url)
      if (url.searchParams.has("effective") === (denied === "effective"))
        throw new SignalOpenstackApiError("Denied", 403)
      return responseForUser(url)
    })
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(result.roles).toHaveLength(1)
    expect(result.complete).toBe(false)
    expect(result.issues).toContain(`${denied}-forbidden`)
  })
  it("does not access the directory when both assignment reads are denied", async () => {
    const { caller, get } = setup(() => {
      throw new SignalOpenstackApiError("Denied", 403)
    })
    await expect(caller.getUserDetails({ project_id: "p", user_id: "alice" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
    expect(get).toHaveBeenCalledTimes(2)
  })
  it.each([
    [403, "forbidden"],
    [404, "missing"],
    [500, "error"],
  ] as const)("retains roles when the user lookup returns HTTP %s", async (status, state) => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/users/alice") throw new SignalOpenstackApiError("private response", status)
      return responseForUser(url)
    })
    const result = await caller.getUserDetails({ project_id: "p", user_id: "alice" })
    expect(result.identityState).toBe(state)
    expect(result.roles).toHaveLength(1)
    expect(JSON.stringify(result)).not.toContain("private response")
  })
  it("propagates user-lookup session expiry", async () => {
    const { caller } = setup((url) => {
      if (url.pathname === "/v3/users/alice") throw new SignalOpenstackApiError("Expired", 401)
      return responseForUser(url)
    })
    await expect(caller.getUserDetails({ project_id: "p", user_id: "alice" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    })
  })
  it.each(["", ".", "..", "a/b", "a?token", "a#fragment", "a\\b"])(
    "rejects invalid user ID %s before reads",
    async (userId) => {
      const { caller, get } = setup(responseForUser)
      await expect(caller.getUserDetails({ project_id: "p", user_id: userId })).rejects.toThrow()
      expect(get).not.toHaveBeenCalled()
    }
  )
})
