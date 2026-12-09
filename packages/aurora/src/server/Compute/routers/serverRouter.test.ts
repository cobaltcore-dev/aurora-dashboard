import { describe, it, expect, vi } from "vitest"
import { SignalOpenstackApiError } from "@cobaltcore-dev/signal-openstack"
import { auroraRouter, createCallerFactory } from "../../trpc"
import type { AuroraPortalContext } from "../../context"
import { serverRouter } from "./serverRouter"

const serverId = "123e4567-e89b-12d3-a456-426614174002"

function setup() {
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
    const h = setup()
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
    const h = setup()
    h.get.mockResolvedValue({ json: async () => ({ server: { id: serverId, name: "Private", tenant_id } }) })
    await expect(h.caller.getServerById({ project_id: "project-1", serverId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    })
  })

  it("rejects a response for a different server", async () => {
    const h = setup()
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
    const h = setup()
    h.get.mockRejectedValue(new SignalOpenstackApiError("Nova request failed", status as number))
    await expect(h.caller.getServerById({ project_id: "project-1", serverId })).rejects.toMatchObject({ code })
  })

  it("rejects invalid IDs before calling Nova", async () => {
    const h = setup()
    await expect(h.caller.getServerById({ project_id: "project-1", serverId: "../servers" })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    })
    expect(h.get).not.toHaveBeenCalled()
  })
})
