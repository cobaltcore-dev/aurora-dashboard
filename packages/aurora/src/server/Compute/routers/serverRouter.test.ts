import { describe, it, expect, vi } from "vitest"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import { auroraRouter, createCallerFactory } from "../../trpc"
import type { AuroraPortalContext } from "../../context"
import { serverRouter } from "./serverRouter"

const serverId = "123e4567-e89b-12d3-a456-426614174002"

function setupNameLookup() {
  const get = vi.fn()
  const session = { service: vi.fn().mockReturnValue({ get }) }
  const rescopeSession = vi.fn().mockResolvedValue(session)
  const controller = new AbortController()
  const ctx = {
    validateSession: () => true,
    rescopeSession,
    signal: controller.signal,
  } as unknown as AuroraPortalContext
  const caller = createCallerFactory(auroraRouter(serverRouter))(ctx)
  return { get, session, rescopeSession, controller, caller }
}

describe("server name lookup", () => {
  it("uses the scoped server-show endpoint and returns only the identity", async () => {
    const h = setupNameLookup()
    h.get.mockResolvedValue({
      json: async () => ({ server: { id: serverId, name: "Database", tenant_id: "project-1", metadata: {} } }),
    })
    expect(await h.caller.getServerById({ project_id: "project-1", serverId })).toEqual({
      id: serverId,
      name: "Database",
    })
    expect(h.rescopeSession).toHaveBeenCalledWith({ projectId: "project-1" })
    expect(h.session.service).toHaveBeenCalledWith("compute")
    expect(h.get).toHaveBeenCalledExactlyOnceWith(`servers/${serverId}`, { signal: expect.any(AbortSignal) })
    const signal = h.get.mock.calls[0][1].signal as AbortSignal
    h.controller.abort()
    expect(signal.aborted).toBe(true)
  })

  it.each(["another-project", undefined, null])("does not expose a server with owner %s", async (tenant_id) => {
    const h = setupNameLookup()
    h.get.mockResolvedValue({ json: async () => ({ server: { id: serverId, name: "Private", tenant_id } }) })
    await expect(h.caller.getServerById({ project_id: "project-1", serverId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
  })

  it("rejects a response for a different server", async () => {
    const h = setupNameLookup()
    h.get.mockResolvedValue({
      json: async () => ({ server: { id: "another-server", name: "Other", tenant_id: "project-1" } }),
    })
    await expect(h.caller.getServerById({ project_id: "project-1", serverId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
  })

  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [503, "INTERNAL_SERVER_ERROR"],
  ])("preserves Nova error %s", async (status, code) => {
    const h = setupNameLookup()
    h.get.mockRejectedValue(new SignalOpenstackApiError("Nova request failed", status as number))
    await expect(h.caller.getServerById({ project_id: "project-1", serverId })).rejects.toMatchObject({ code })
  })

  it("rejects invalid IDs before calling Nova", async () => {
    const h = setupNameLookup()
    await expect(h.caller.getServerById({ project_id: "project-1", serverId: "../servers" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    })
    expect(h.get).not.toHaveBeenCalled()
  })
})

const PROJECT_ID = "project-1"
const SERVER_ID = "server-1"
const VOLUME_ID = "123e4567-e89b-12d3-a456-426614174000"

function setup(catalogTypes = ["compute", "network", "volumev3"]) {
  const get = vi.fn()
  const service = vi.fn((type: string) => ({ type, get }))
  const session = {
    getToken: () => ({
      tokenData: { project: { id: PROJECT_ID }, catalog: catalogTypes.map((type) => ({ type, name: type })) },
    }),
    service,
  }
  const ctx = {
    validateSession: () => true,
    rescopeSession: vi.fn(async () => session),
    openstack: session,
  } as unknown as AuroraPortalContext
  const caller = createCallerFactory(auroraRouter({ compute: auroraRouter(serverRouter) }))(ctx)
  const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body })
  const requested = () => get.mock.calls.map(([path]) => path as string)
  return { get, service, caller, ok, requested }
}

const port = (id: string, securityGroups: string[], ips: string[], name = "") => ({
  id,
  name,
  fixed_ips: ips.map((ip_address) => ({ subnet_id: "subnet-1", ip_address })),
  security_groups: securityGroups,
  // Fields the instance details don't use; must not be required by the scope-local schema.
  network_id: "net-1",
})

describe("compute.getServerSecurityGroups", () => {
  it("resolves the groups of the server's ports with names, ports and IPs", async () => {
    const h = setup()
    h.get.mockImplementation(async (path: string) =>
      path.startsWith("v2.0/ports")
        ? h.ok({
            ports: [
              port("port-a", ["sg-default", "sg-web"], ["10.0.0.5", "fd00::5"]),
              port("port-b", ["sg-default"], ["10.0.1.7"], "eth1"),
            ],
          })
        : h.ok({ security_groups: [{ id: "sg-default", name: "default" }] })
    )

    const result = await h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })

    expect(result).toEqual([
      {
        id: "sg-default",
        name: "default",
        ports: [
          { id: "port-a", name: "", ip_addresses: ["10.0.0.5", "fd00::5"] },
          { id: "port-b", name: "eth1", ip_addresses: ["10.0.1.7"] },
        ],
      },
      { id: "sg-web", name: undefined, ports: [{ id: "port-a", name: "", ip_addresses: ["10.0.0.5", "fd00::5"] }] },
    ])
    expect(h.service).toHaveBeenCalledWith("network")
  })

  it("requests only the server's ports, with just the shown fields, and all group names in one request", async () => {
    const h = setup()
    h.get.mockImplementation(async (path: string) =>
      path.startsWith("v2.0/ports")
        ? h.ok({ ports: [port("port-a", ["sg-1", "sg-2"], [])] })
        : h.ok({ security_groups: [] })
    )

    await h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })

    expect(h.get).toHaveBeenCalledTimes(2)
    const [portsPath, groupsPath] = h.requested()
    const portsParams = new URLSearchParams(portsPath.split("?")[1])
    expect(portsPath.startsWith("v2.0/ports?")).toBe(true)
    expect(portsParams.get("device_id")).toBe(SERVER_ID)
    expect(portsParams.get("project_id")).toBe(PROJECT_ID)
    expect(portsParams.getAll("fields")).toEqual(["id", "name", "fixed_ips", "security_groups"])
    const groupParams = new URLSearchParams(groupsPath.split("?")[1])
    expect(groupsPath.startsWith("v2.0/security-groups?")).toBe(true)
    expect(groupParams.getAll("id")).toEqual(["sg-1", "sg-2"])
    expect(groupParams.getAll("fields")).toEqual(["id", "name"])
  })

  it("fails instead of returning an incomplete list when Neutron paginates the server's ports", async () => {
    const h = setup()
    h.get.mockResolvedValue(
      h.ok({
        ports: [port("port-a", ["sg-1"], [])],
        ports_links: [{ rel: "next", href: "https://neutron.example/v2.0/ports?device_id=server-1&marker=port-a" }],
      })
    )

    await expect(
      h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })
    ).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR", message: "Could not read all of the server's ports." })
    // No second page is requested.
    expect(h.get).toHaveBeenCalledTimes(1)
  })

  it("returns no groups and skips the name lookup when the server has no ports", async () => {
    const h = setup()
    h.get.mockResolvedValue(h.ok({ ports: [] }))

    expect(await h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })).toEqual([])
    expect(h.get).toHaveBeenCalledTimes(1)
  })

  it("keeps the IDs when the name lookup fails", async () => {
    const h = setup()
    h.get.mockImplementation(async (path: string) => {
      if (path.startsWith("v2.0/ports")) return h.ok({ ports: [port("port-a", ["sg-1"], [])] })
      throw new SignalOpenstackApiError("Forbidden", 403)
    })

    const [group] = await h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })

    expect(group).toMatchObject({ id: "sg-1", name: undefined })
  })

  it.each([
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [500, "INTERNAL_SERVER_ERROR"],
  ])("maps a Neutron %s on the ports to %s", async (status, code) => {
    const h = setup()
    h.get.mockRejectedValue(new SignalOpenstackApiError("backend detail", status))

    await expect(
      h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })
    ).rejects.toMatchObject({ code })
  })

  it("reports NOT_FOUND without a request when the network service is not in the catalog", async () => {
    const h = setup(["compute"])

    await expect(
      h.caller.compute.getServerSecurityGroups({ project_id: PROJECT_ID, server_id: SERVER_ID })
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "The network service is not available." })
    expect(h.get).not.toHaveBeenCalled()
  })
})

describe("compute.getAttachedVolume", () => {
  it("reads the volume name from Cinder", async () => {
    const h = setup()
    h.get.mockResolvedValue(h.ok({ volume: { id: VOLUME_ID, name: "data-disk", status: "in-use" } }))

    expect(await h.caller.compute.getAttachedVolume({ project_id: PROJECT_ID, volume_id: VOLUME_ID })).toEqual({
      id: VOLUME_ID,
      name: "data-disk",
    })
    expect(h.service).toHaveBeenCalledWith("volumev3")
    expect(h.get).toHaveBeenCalledWith(`volumes/${VOLUME_ID}`, {
      headers: { "OpenStack-API-Version": "volume 3.0" },
    })
  })

  it("falls back to another Cinder catalog type", async () => {
    const h = setup(["compute", "block-storage"])
    h.get.mockResolvedValue(h.ok({ volume: { id: VOLUME_ID, name: null } }))

    expect(await h.caller.compute.getAttachedVolume({ project_id: PROJECT_ID, volume_id: VOLUME_ID })).toEqual({
      id: VOLUME_ID,
      name: null,
    })
    expect(h.service).toHaveBeenCalledWith("block-storage")
  })

  it("maps a Cinder 404 to NOT_FOUND without passing the backend message through", async () => {
    const h = setup()
    h.get.mockResolvedValue({ ok: false, status: 404, json: async () => ({ secret: "private" }) })

    await expect(
      h.caller.compute.getAttachedVolume({ project_id: PROJECT_ID, volume_id: VOLUME_ID })
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "Could not read volume." })
  })

  it("reports NOT_FOUND without a request when block storage is not in the catalog", async () => {
    const h = setup(["compute"])

    await expect(
      h.caller.compute.getAttachedVolume({ project_id: PROJECT_ID, volume_id: VOLUME_ID })
    ).rejects.toMatchObject({ code: "NOT_FOUND", message: "The block storage service is not available." })
    expect(h.get).not.toHaveBeenCalled()
  })

  it("rejects a non-UUID volume id before calling Cinder", async () => {
    const h = setup()

    await expect(
      h.caller.compute.getAttachedVolume({ project_id: PROJECT_ID, volume_id: "../other" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" })
    expect(h.get).not.toHaveBeenCalled()
  })
})
