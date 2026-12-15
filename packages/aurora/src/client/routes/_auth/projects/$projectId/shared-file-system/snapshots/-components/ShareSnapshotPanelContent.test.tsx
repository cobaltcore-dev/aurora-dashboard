import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { type ReactNode } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { ShareSnapshot } from "@/server/SharedFileSystem/types/snapshot"
import { ShareSnapshotPanelContent } from "./ShareSnapshotPanelContent"

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

const { mockGetSnapshotByIdQuery, mockPermissions } = vi.hoisted(() => ({
  mockGetSnapshotByIdQuery: vi.fn(),
  mockPermissions: vi.fn(),
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getSnapshotById: { useQuery: mockGetSnapshotByIdQuery },
    },
  },
}))

vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => mockPermissions(),
}))

vi.mock("@/client/hooks/useProjectId", () => ({ useProjectId: () => "proj-1" }))

vi.mock("./ShareSnapshotDetailsView", () => ({
  ShareSnapshotDetailsView: ({ currentShareId }: { currentShareId?: string }) => (
    <div data-testid="share-snapshot-details-view" data-current-share-id={currentShareId}>
      Details View
    </div>
  ),
}))

const TestWrapper = ({ children }: { children: ReactNode }) => <I18nProvider i18n={i18n}>{children}</I18nProvider>

const mockSnapshot: ShareSnapshot = {
  id: "snap-123",
  name: "my-snapshot",
  status: "available",
  size: 10,
  share_proto: "nfs",
  description: null,
  created_at: null,
  share_id: null,
  updated_at: null,
  project_id: null,
  share_size: null,
}

const renderContent = () =>
  render(<ShareSnapshotPanelContent projectId="proj-1" snapshotId="snap-123" currentShareId="share-1" />, {
    wrapper: TestWrapper,
  })

describe("ShareSnapshotPanelContent", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockPermissions.mockReturnValue({ isPending: false, canReadSnapshots: true })
    mockGetSnapshotByIdQuery.mockReturnValue({
      data: mockSnapshot,
      status: "success",
      error: null,
      refetch: vi.fn(),
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders the loading state", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({ data: undefined, status: "pending", error: null, refetch: vi.fn() })
    renderContent()
    expect(screen.getByText("Loading Share Snapshot Details…")).toBeInTheDocument()
  })

  it("renders the loading state while permissions load", () => {
    mockPermissions.mockReturnValue({ isPending: true, canReadSnapshots: false })
    renderContent()
    expect(screen.getByText("Loading Share Snapshot Details…")).toBeInTheDocument()
  })

  it("renders the not found state inside the Panel, without back buttons", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({
      data: undefined,
      status: "error",
      error: { data: { code: "NOT_FOUND" } },
      refetch: vi.fn(),
    })
    renderContent()
    expect(screen.getByText("Share Snapshot Not Found")).toBeInTheDocument()
    expect(
      screen.getByText("This share snapshot does not exist or is not accessible in this project.")
    ).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("renders the forbidden state", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({
      data: undefined,
      status: "error",
      error: { data: { code: "FORBIDDEN" } },
      refetch: vi.fn(),
    })
    renderContent()
    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")
    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(
      screen.getByText("You do not have the required permissions to view this share snapshot.")
    ).toBeInTheDocument()
  })

  it("renders a generic error and allows retry", async () => {
    const refetch = vi.fn()
    mockGetSnapshotByIdQuery.mockReturnValue({
      data: undefined,
      status: "error",
      error: { data: { code: "INTERNAL_SERVER_ERROR" } },
      refetch,
    })
    renderContent()
    expect(screen.getByText("Error Loading Share Snapshot")).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
    expect(refetch).toHaveBeenCalledOnce()
  })

  it("shows the no-permission message and does not run the query without canReadSnapshots", () => {
    mockPermissions.mockReturnValue({ isPending: false, canReadSnapshots: false })
    mockGetSnapshotByIdQuery.mockReturnValue({ data: undefined, status: "pending", error: null, refetch: vi.fn() })
    renderContent()

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()

    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(screen.getByText("You don't have permission to view snapshots in this project.")).toBeInTheDocument()
    expect(mockGetSnapshotByIdQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", snapshotId: "snap-123" },
      { retry: false, enabled: false }
    )
  })

  it("renders the details view with the current share on success", () => {
    renderContent()
    expect(screen.getByTestId("share-snapshot-details-view")).toHaveAttribute("data-current-share-id", "share-1")
    expect(mockGetSnapshotByIdQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", snapshotId: "snap-123" },
      { retry: false, enabled: true }
    )
  })
})
