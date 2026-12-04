import { describe, expect, it, vi } from "vitest"
import { z } from "zod"
import type { SignalOpenstackServiceType } from "@cobaltcore-dev/signal-openstack"
import { MAX_ASSIGNMENT_PAGES, MAX_ASSIGNMENT_RECORDS, readCollection } from "./collections"

const schema = z.object({ roles: z.array(z.number()), links: z.object({ next: z.string().nullable() }) })
function service(get: ReturnType<typeof vi.fn>, endpoint = "https://identity.test/v3") {
  return { get, getEndpoint: () => endpoint } as unknown as SignalOpenstackServiceType
}
const reply = (roles: number[], next: string | null) => ({ ok: true, json: async () => ({ roles, links: { next } }) })

describe("bounded Identity collections", () => {
  it.each([
    ["https://identity.test", "/v3/roles"],
    ["https://identity.test/", "/v3/roles"],
    ["https://identity.test/v3", "/v3/roles"],
    ["https://identity.test/v3/", "/v3/roles"],
    ["https://identity.test/identity", "/identity/v3/roles"],
    ["https://identity.test/identity/v3/", "/identity/v3/roles"],
  ])("uses the v3 collection path for endpoint %s", async (endpoint, pathname) => {
    const get = vi.fn(async (url: string) => {
      expect(new URL(url).pathname).toBe(pathname)
      return reply([], null)
    })
    await readCollection(
      service(get, endpoint),
      "roles",
      new URLSearchParams(),
      schema,
      (data) => data.roles,
      new AbortController().signal
    )
    expect(new URL(get.mock.calls[0][0]).pathname).toBe(pathname)
  })
  it("stops at the iteration bound without claiming completeness", async () => {
    const get = vi.fn(async () => reply([], `?marker=${get.mock.calls.length}`))
    const result = await readCollection(
      service(get),
      "roles",
      new URLSearchParams(),
      schema,
      (data) => data.roles,
      new AbortController().signal
    )
    expect(get).toHaveBeenCalledTimes(MAX_ASSIGNMENT_PAGES)
    expect(result.complete).toBe(false)
  })
  it("bounds records even if one upstream page is oversized", async () => {
    const get = vi.fn(async () =>
      reply(
        Array.from({ length: MAX_ASSIGNMENT_RECORDS + 1 }, (_, index) => index),
        null
      )
    )
    const result = await readCollection(
      service(get),
      "roles",
      new URLSearchParams(),
      schema,
      (data) => data.roles,
      new AbortController().signal
    )
    expect(result.items).toHaveLength(MAX_ASSIGNMENT_RECORDS)
    expect(result.complete).toBe(false)
  })
  it("cancels an in-flight read instead of reporting an empty collection", async () => {
    const controller = new AbortController()
    const get = vi.fn(
      (_url: string, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true })
        })
    )
    const request = readCollection(
      service(get),
      "roles",
      new URLSearchParams(),
      schema,
      (data) => data.roles,
      controller.signal
    )
    controller.abort(new Error("Read cancelled"))
    await expect(request).rejects.toThrow("Read cancelled")
  })
})
