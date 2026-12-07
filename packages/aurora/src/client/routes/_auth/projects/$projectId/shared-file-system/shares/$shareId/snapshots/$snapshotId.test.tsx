import { render, screen } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$snapshotId"

const h = vi.hoisted(() => ({
  data: undefined as { id: string; share_id?: string | null } | undefined,
  navigate: vi.fn(),
  matches: [] as { routeId: string; params: Record<string, string> }[],
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1", snapshotId: "snap-1" }),
  }),
  useNavigate: () => h.navigate,
  useMatches: () => h.matches,
}))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getSnapshotById: { useQuery: () => ({ data: h.data }) } } },
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotLayout",
  () => ({
    ShareSnapshotLayout: ({ routeId }: { routeId: string }) => <div data-testid="layout">{routeId}</div>,
  })
)

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("snapshot under its share ($shareId/snapshots/$snapshotId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.matches = []
    h.data = undefined
  })

  it("renders the snapshot layout with its own crumb key", () => {
    render(<Page />)
    expect(screen.getByTestId("layout")).toHaveTextContent(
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

  it("keeps the source share open when it moves the snapshot under the share it belongs to", () => {
    h.data = { id: "snap-1", share_id: "share-2" }
    h.matches = [
      {
        routeId:
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId/source-share/$sourceShareId",
        params: { sourceShareId: "share-2" },
      },
    ]
    render(<Page />)
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId/source-share/$sourceShareId",
      params: { projectId: "proj-1", shareId: "share-2", snapshotId: "snap-1", sourceShareId: "share-2" },
      search: true,
      replace: true,
    })
  })
})
