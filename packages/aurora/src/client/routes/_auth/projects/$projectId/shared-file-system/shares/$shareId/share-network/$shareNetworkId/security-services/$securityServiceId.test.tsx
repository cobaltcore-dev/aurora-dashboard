import { render } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$securityServiceId"

type PageProps = { routeId: string; securityServiceId: string; onUnrelated: () => void }

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  pageProps: undefined as PageProps | undefined,
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1", shareNetworkId: "net-1", securityServiceId: "sec-1" }),
  }),
  useNavigate: () => h.navigate,
  useRouter: () => ({ invalidate: vi.fn() }),
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetail",
  () => ({ SecurityServiceLoadError: () => null })
)
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/SecurityServiceInShareNetwork",
  () => ({
    SecurityServiceInShareNetwork: (props: PageProps) => {
      h.pageProps = props
      return null
    },
  })
)

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("security service of a share's share network (shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.pageProps = undefined
  })

  it("renders the security service under its own route id", () => {
    render(<Page />)
    expect(h.pageProps).toMatchObject({
      securityServiceId: "sec-1",
      routeId:
        "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId",
    })
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("leaves for the canonical security service address when the share network doesn't have it", () => {
    render(<Page />)
    h.pageProps?.onUnrelated()
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/security-services/$securityServiceId",
      params: { projectId: "proj-1", securityServiceId: "sec-1" },
      replace: true,
    })
  })
})
