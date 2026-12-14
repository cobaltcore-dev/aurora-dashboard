import { describe, expect, it } from "vitest"
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"
import { isShareNetworkDetailsTab, sortShareServers } from "./shareNetworkDetailUtils"

describe("isShareNetworkDetailsTab", () => {
  it.each(["subnets", "security-services", "share-servers"])("accepts %s", (tab) => {
    expect(isShareNetworkDetailsTab(tab)).toBe(true)
  })

  it.each(["", "share_servers", undefined, 1])("rejects %s", (tab) => {
    expect(isShareNetworkDetailsTab(tab)).toBe(false)
  })
})

describe("sortShareServers", () => {
  const server = (id: string, status?: string | null): ShareServer => ({ id, status })

  it("ranks error states first, then transitional, then active, then missing", () => {
    const sorted = sortShareServers([
      server("a-missing"),
      server("b-active", "active"),
      server("c-creating", "creating"),
      server("d-unknown", "something_new"),
      server("e-error", "error"),
      server("f-error-deleting", "error_deleting"),
      server("g-manage-error", "manage_error"),
      server("h-unmanage-error", "unmanage_error"),
      server("i-deleting", "deleting"),
    ])
    expect(sorted.map((s) => s.id)).toEqual([
      "e-error",
      "f-error-deleting",
      "g-manage-error",
      "h-unmanage-error",
      "c-creating",
      "d-unknown",
      "i-deleting",
      "b-active",
      "a-missing",
    ])
  })

  it("breaks ties by id and does not mutate the input", () => {
    const input = [server("b", "active"), server("a", "active")]
    expect(sortShareServers(input).map((s) => s.id)).toEqual(["a", "b"])
    expect(input.map((s) => s.id)).toEqual(["b", "a"])
  })
})
