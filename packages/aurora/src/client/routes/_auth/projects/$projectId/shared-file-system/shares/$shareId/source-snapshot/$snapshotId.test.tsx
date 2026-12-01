import { render, screen } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$snapshotId"

const h = vi.hoisted(() => ({
  share: undefined as { id: string; snapshot_id?: string | null } | undefined,
  snapshot: undefined as { id: string; share_id?: string | null } | undefined,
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
  trpcReact: {
    sharedFileSystem: {
      getShareById: { useQuery: () => ({ data: h.share }) },
      getSnapshotById: { useQuery: () => ({ data: h.snapshot }) },
    },
  },
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotLayout",
  () => ({
    ShareSnapshotLayout: ({ routeId }: { routeId: string }) => <div data-testid="layout">{routeId}</div>,
  })
)

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("source snapshot of a share ($shareId/source-snapshot/$snapshotId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.matches = []
    h.share = undefined
    h.snapshot = undefined
  })

  it("renders the snapshot layout with its own crumb key, and waits while the data loads", () => {
    render(<Page />)
    expect(screen.getByTestId("layout")).toHaveTextContent(
      "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId"
    )
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("stays when the share was created from the snapshot, even though the snapshot belongs to another share", () => {
    h.share = { id: "share-1", snapshot_id: "snap-1" }
    h.snapshot = { id: "snap-1", share_id: "share-2" }
    render(<Page />)
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("opens the snapshot under the share it belongs to when it is not the share's source snapshot", () => {
    h.share = { id: "share-1", snapshot_id: "snap-9" }
    h.snapshot = { id: "snap-1", share_id: "share-2" }
    render(<Page />)
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId",
      params: { projectId: "proj-1", shareId: "share-2", snapshotId: "snap-1" },
      replace: true,
    })
  })

  it("stays when the snapshot's own share is unknown", () => {
    h.share = { id: "share-1", snapshot_id: null }
    h.snapshot = { id: "snap-1", share_id: null }
    render(<Page />)
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("keeps the source share open when it moves the snapshot under the share it belongs to", () => {
    h.share = { id: "share-1", snapshot_id: "snap-9" }
    h.snapshot = { id: "snap-1", share_id: "share-2" }
    h.matches = [
      {
        routeId:
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId/source-share/$sourceShareId",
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
