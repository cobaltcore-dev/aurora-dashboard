import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ShareDetailsTab } from "@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/shareDetailUtils"
import { SourceShareDetail } from "./SourceShareDetail"

const h = vi.hoisted(() => ({
  snapshot: undefined as { id: string; share_id?: string | null } | undefined,
  share: undefined as { id: string; name?: string | null } | undefined,
  navigate: vi.fn(),
  setBreadcrumb: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => h.navigate }))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: h.setBreadcrumb }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getSnapshotById: { useQuery: () => ({ data: h.snapshot }) },
      getShareById: { useQuery: () => ({ data: h.share }) },
    },
  },
}))
vi.mock("@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/ShareDetail", () => ({
  ShareDetail: ({ shareId, activeTab }: { shareId: string; activeTab: string }) => (
    <div data-testid="share-detail">{`${shareId}:${activeTab}`}</div>
  ),
}))

const renderDetail = (activeTab: ShareDetailsTab = "export-locations") =>
  render(
    <SourceShareDetail
      projectId="proj-1"
      snapshotId="snap-1"
      sourceShareId="share-2"
      routeId="source-share-route"
      activeTab={activeTab}
      onTabChange={vi.fn()}
    />
  )

describe("SourceShareDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.snapshot = undefined
    h.share = undefined
  })

  it("renders the share detail of the source share with the active tab", () => {
    renderDetail("replicas")
    expect(screen.getByTestId("share-detail")).toHaveTextContent("share-2:replicas")
  })

  it("sets the share's crumb to its ID while loading, then to its name", () => {
    const { rerender } = renderDetail()
    expect(h.setBreadcrumb).toHaveBeenCalledWith("source-share-route", "share-2")

    h.share = { id: "share-2", name: "backup-share" }
    rerender(
      <SourceShareDetail
        projectId="proj-1"
        snapshotId="snap-1"
        sourceShareId="share-2"
        routeId="source-share-route"
        activeTab="export-locations"
        onTabChange={vi.fn()}
      />
    )
    expect(h.setBreadcrumb).toHaveBeenLastCalledWith("source-share-route", "backup-share")
  })

  it("stays when the snapshot was taken of the share", () => {
    h.snapshot = { id: "snap-1", share_id: "share-2" }
    renderDetail()
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("stays while the snapshot's share is unknown", () => {
    h.snapshot = { id: "snap-1", share_id: null }
    renderDetail()
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("opens the share at its own address, keeping a non-default tab, when the snapshot was taken of another share", () => {
    h.snapshot = { id: "snap-1", share_id: "share-9" }
    renderDetail("snapshots")
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params: { projectId: "proj-1", shareId: "share-2" },
      search: { tab: "snapshots" },
      replace: true,
    })
  })

  it("drops the default tab from the redirect", () => {
    h.snapshot = { id: "snap-1", share_id: "share-9" }
    renderDetail()
    expect(h.navigate).toHaveBeenCalledWith(expect.objectContaining({ search: { tab: undefined } }))
  })
})
