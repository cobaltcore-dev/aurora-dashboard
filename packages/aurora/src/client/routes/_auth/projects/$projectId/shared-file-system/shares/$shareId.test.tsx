import { render } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$shareId"

const h = vi.hoisted(() => ({
  data: undefined as { id: string; name?: string | null } | undefined,
  setBreadcrumb: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1" }),
  }),
  Outlet: () => <div data-testid="outlet" />,
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: h.setBreadcrumb }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getShareById: { useQuery: h.useQuery } } },
}))

const ROUTE_ID = "/_auth/projects/$projectId/shared-file-system/shares/$shareId"
const Layout = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("share layout ($shareId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.data = undefined
    h.useQuery.mockImplementation(() => ({ data: h.data }))
  })

  it("owns the share's crumb: the ID while loading", () => {
    render(<Layout />)
    expect(h.useQuery).toHaveBeenCalledWith({ project_id: "proj-1", shareId: "share-1" }, { retry: false })
    expect(h.setBreadcrumb).toHaveBeenCalledWith(ROUTE_ID, "share-1")
  })

  it("owns the share's crumb: the name once loaded", () => {
    h.data = { id: "share-1", name: "my-share" }
    render(<Layout />)
    expect(h.setBreadcrumb).toHaveBeenCalledWith(ROUTE_ID, "my-share")
  })
})
