import { render } from "@testing-library/react"
import type { ComponentType } from "react"
import { describe, expect, it, vi } from "vitest"
import { Route } from "./$shareNetworkId"

const h = vi.hoisted(() => ({ layoutProps: vi.fn() }))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareNetworkId: "net-1" }),
  }),
}))
vi.mock("./$shareNetworkId/-components/ShareNetworkLayout", () => ({
  ShareNetworkLayout: (props: unknown) => {
    h.layoutProps(props)
    return null
  },
}))

const Layout = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("share network opened from the Share Networks list (share-networks/$shareNetworkId)", () => {
  it("renders the share network layout with its own route, security service and share server routes and tab paths", () => {
    render(<Layout />)
    expect(h.layoutProps).toHaveBeenCalledWith({
      projectId: "proj-1",
      shareNetworkId: "net-1",
      routeId: "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      securityServiceRouteId:
        "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId",
      securityServicesTabPath:
        "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services",
      shareServerRouteId:
        "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers/$shareServerId",
      shareServersTabPath: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers",
    })
  })
})
