import { describe, expect, it } from "vitest"
import { isRedirect } from "@tanstack/react-router"
import { Route } from "./index"

type BeforeLoad = (ctx: { params: Record<string, string> }) => unknown

describe("security services of a share network (share-networks/$shareNetworkId/security-services)", () => {
  it("sends the share network's crumb back to its Security Services tab, replacing the history entry", () => {
    const beforeLoad = (Route.options as unknown as { beforeLoad: BeforeLoad }).beforeLoad
    const params = { projectId: "proj-1", shareNetworkId: "net-1" }

    let thrown: unknown
    try {
      beforeLoad({ params })
    } catch (error) {
      thrown = error
    }

    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: unknown }).options).toMatchObject({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      params,
      search: { tab: "security-services" },
      replace: true,
    })
  })
})
