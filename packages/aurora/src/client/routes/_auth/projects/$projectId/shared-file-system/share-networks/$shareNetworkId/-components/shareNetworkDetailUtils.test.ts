import { describe, expect, it } from "vitest"
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { isSecurityServiceInShareNetwork, isShareNetworkDetailsTab, sortShareServers } from "./shareNetworkDetailUtils"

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

describe("isSecurityServiceInShareNetwork", () => {
  const services = [{ id: "sec-1" }, { id: "sec-2" }] as SecurityService[]

  it("is undefined while the list is unknown", () => {
    expect(isSecurityServiceInShareNetwork(undefined, "sec-1")).toBeUndefined()
  })

  it("is true when the list contains the service", () => {
    expect(isSecurityServiceInShareNetwork(services, "sec-2")).toBe(true)
  })

  it("is false when the list does not contain the service", () => {
    expect(isSecurityServiceInShareNetwork(services, "sec-9")).toBe(false)
  })
})
