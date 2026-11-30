import { render, screen } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$snapshotId"

const h = vi.hoisted(() => ({
  data: undefined as { id: string; share_id?: string | null } | undefined,
  navigate: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1", snapshotId: "snap-1" }),
  }),
  useNavigate: () => h.navigate,
  useRouter: () => ({ invalidate: vi.fn() }),
}))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getSnapshotById: { useQuery: () => ({ data: h.data }) } } },
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotDetail",
  () => ({
    ShareSnapshotDetail: ({ routeId }: { routeId: string }) => <div data-testid="detail">{routeId}</div>,
    ShareSnapshotLoadError: () => null,
  })
)

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("snapshot under its share ($shareId/snapshots/$snapshotId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.data = undefined
  })

  it("renders the snapshot detail with its own crumb key", () => {
    render(<Page />)
    expect(screen.getByTestId("detail")).toHaveTextContent(
      "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId"
    )
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("stays when the snapshot belongs to the share", () => {
    h.data = { id: "snap-1", share_id: "share-1" }
    render(<Page />)
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("opens the snapshot under the share it belongs to when it belongs to another share", () => {
    h.data = { id: "snap-1", share_id: "share-2" }
    render(<Page />)
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
      params: { projectId: "proj-1", shareId: "share-2", snapshotId: "snap-1" },
      replace: true,
    })
  })
})
