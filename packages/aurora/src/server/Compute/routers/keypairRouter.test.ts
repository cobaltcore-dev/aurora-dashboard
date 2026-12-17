import { describe, expect, it, vi } from "vitest"
import type { FastifyReply, FastifyRequest } from "fastify"
import { createCallerFactory, auroraRouter } from "../../trpc"
import { keypairRouter } from "./keypairRouter"

const keypairs = [
  { keypair: { name: "key-one", public_key: "ssh-rsa key-one" } },
  { keypair: { name: "key-two", public_key: "ssh-rsa key-two" } },
]

const createMockContext = () => {
  const compute = {
    get: vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue({ keypairs }),
    }),
  }
  const openstack = {
    service: vi.fn().mockReturnValue(compute),
    getToken: vi.fn().mockReturnValue({ tokenData: { user: { id: "user-123" } } }),
  }

  return {
    req: { headers: {} } as FastifyRequest,
    res: { setCookie: vi.fn() } as unknown as FastifyReply,
    signal: new AbortController().signal,
    validateSession: vi.fn().mockReturnValue(true),
    identityEndpoint: "http://identity.example.com/",
    imageMetadataExcludedProperties: [],
    createSession: vi.fn().mockResolvedValue(openstack),
    terminateSession: vi.fn().mockResolvedValue(undefined),
    rescopeSession: vi.fn().mockResolvedValue(openstack),
    compute,
  }
}

const createCaller = createCallerFactory(auroraRouter({ compute: { keypairs: keypairRouter } }))

describe("keypairRouter", () => {
  it("returns flat keypair objects and filters by the authenticated user", async () => {
    const ctx = createMockContext()
    const caller = createCaller(ctx)

    const result = await caller.compute.keypairs.list({ project_id: "project-123" })

    expect(result).toEqual([
      { name: "key-one", public_key: "ssh-rsa key-one" },
      { name: "key-two", public_key: "ssh-rsa key-two" },
    ])
    expect(ctx.compute.get).toHaveBeenCalledWith("os-keypairs", {
      queryParams: { user_id: "user-123" },
    })
  })
})

describe("keypairRouter.getByName", () => {
  it("returns keypair by name", async () => {
    const ctx = createMockContext()
    ctx.compute.get.mockResolvedValue({
      json: vi.fn().mockResolvedValue({ keypair: { name: "key-one", public_key: "ssh-rsa key-one" } }),
    })
    const caller = createCaller(ctx)

    const result = await caller.compute.keypairs.getByName({ project_id: "project-123", keypairName: "key-one" })

    expect(result).toEqual({ name: "key-one", public_key: "ssh-rsa key-one" })
    expect(ctx.compute.get).toHaveBeenCalledWith("os-keypairs/key-one", {
      queryParams: { user_id: "user-123" },
    })
  })

  it("rejects an empty keypair name before calling Nova", async () => {
    const ctx = createMockContext()
    const caller = createCaller(ctx)

    await expect(
      caller.compute.keypairs.getByName({ project_id: "project-123", keypairName: "" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" })

    expect(ctx.compute.get).not.toHaveBeenCalled()
  })

  it("rejects keypair name containing '..'", async () => {
    const ctx = createMockContext()
    const caller = createCaller(ctx)

    await expect(
      caller.compute.keypairs.getByName({ project_id: "project-123", keypairName: ".." })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" })

    expect(ctx.compute.get).not.toHaveBeenCalled()
  })

  it("rejects keypair name containing '/'", async () => {
    const ctx = createMockContext()
    const caller = createCaller(ctx)

    await expect(
      caller.compute.keypairs.getByName({ project_id: "project-123", keypairName: "foo/bar" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" })

    expect(ctx.compute.get).not.toHaveBeenCalled()
  })
})
