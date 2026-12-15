import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { type ReactNode, useState } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { Share } from "@/server/SharedFileSystem/types/share"
import { ShareDetailPanel } from "./ShareDetailPanel"

const { mockNavigate, mockGetSnapshotByIdQuery, mockPermissions } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockGetSnapshotByIdQuery: vi.fn(),
  mockPermissions: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getSnapshotById: { useQuery: mockGetSnapshotByIdQuery } } },
}))

vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => mockPermissions(),
}))

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotPanelContent",
  () => ({
    ShareSnapshotPanelContent: ({ snapshotId, currentShareId }: { snapshotId: string; currentShareId: string }) => (
      <div data-testid="snapshot-content" data-current-share-id={currentShareId}>
        content of {snapshotId}
        <button>inner</button>
      </div>
    ),
  })
)

const TestWrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

const share = { id: "share-1", name: "my-share", snapshot_id: "snap-src" } as Share

const snapshot = (overrides: Record<string, unknown> = {}) => ({
  id: "snap-1",
  name: "my-snapshot",
  share_id: "share-1",
  ...overrides,
})

const renderPanel = (
  openedPanel?: { kind: "snapshot" | "source-snapshot"; id: string },
  onClose: () => void = vi.fn()
) =>
  render(<ShareDetailPanel projectId="proj-1" share={share} openedPanel={openedPanel} onClose={onClose} />, {
    wrapper: TestWrapper,
  })

describe("ShareDetailPanel", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockPermissions.mockReturnValue({ canReadSnapshots: true })
    mockGetSnapshotByIdQuery.mockReturnValue({ data: snapshot() })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders no content while closed and does not query", () => {
    renderPanel(undefined)
    expect(screen.queryByTestId("snapshot-content")).not.toBeInTheDocument()
    expect(mockGetSnapshotByIdQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", snapshotId: "" },
      { retry: false, enabled: false }
    )
  })

  it("renders the snapshot content with the snapshot name as heading", () => {
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(screen.getByTestId("snapshot-content")).toHaveAttribute("data-current-share-id", "share-1")
    expect(screen.getByText("content of snap-1")).toBeInTheDocument()
    expect(screen.getByRole("dialog")).toHaveTextContent("my-snapshot")
  })

  it("is 50% of the screen wide", () => {
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(document.querySelector(".juno-panel")).toHaveClass("!w-1/2")
  })

  it("uses the ID as heading while the snapshot loads", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({ data: undefined })
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(screen.getByRole("dialog")).toHaveTextContent("snap-1")
  })

  it("calls onClose from the close icon", async () => {
    const onClose = vi.fn()
    renderPanel({ kind: "snapshot", id: "snap-1" }, onClose)
    await userEvent.setup().click(screen.getByRole("button", { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it("does not redirect for a snapshot of this share", () => {
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it("redirects an unrelated snapshot to the owner share's snapshot Panel", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({ data: snapshot({ share_id: "share-2" }) })
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params: { projectId: "proj-1", shareId: "share-2" },
      search: { tab: "snapshots", panel: "snapshot", id: "snap-1" },
      replace: true,
    })
  })

  it("redirects a source-snapshot that is not the share's source snapshot", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({ data: snapshot({ share_id: "share-2" }) })
    renderPanel({ kind: "source-snapshot", id: "snap-1" })
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params: { projectId: "proj-1", shareId: "share-2" },
      search: { tab: "snapshots", panel: "snapshot", id: "snap-1" },
      replace: true,
    })
  })

  it("does not redirect a source-snapshot that matches the share's snapshot_id", () => {
    mockGetSnapshotByIdQuery.mockReturnValue({ data: snapshot({ id: "snap-src", share_id: "share-2" }) })
    renderPanel({ kind: "source-snapshot", id: "snap-src" })
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(screen.getByTestId("snapshot-content")).toBeInTheDocument()
  })

  it("does not query without snapshot read permission", () => {
    mockPermissions.mockReturnValue({ canReadSnapshots: false })
    renderPanel({ kind: "snapshot", id: "snap-1" })
    expect(mockGetSnapshotByIdQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", snapshotId: "snap-1" },
      { retry: false, enabled: false }
    )
  })

  it("moves focus into the Panel on open and returns it to the trigger on close", async () => {
    const Host = () => {
      const [opened, setOpened] = useState<{ kind: "snapshot"; id: string } | undefined>()
      return (
        <>
          <button onClick={() => setOpened({ kind: "snapshot", id: "snap-1" })}>Show Details</button>
          <ShareDetailPanel
            projectId="proj-1"
            share={share}
            openedPanel={opened}
            onClose={() => setOpened(undefined)}
          />
        </>
      )
    }
    const user = userEvent.setup()
    render(<Host />, { wrapper: TestWrapper })

    const trigger = screen.getByRole("button", { name: "Show Details" })
    trigger.focus()
    await user.keyboard("{Enter}")

    const content = screen.getByTestId("snapshot-content")
    expect(content.parentElement).toHaveFocus()

    await user.click(screen.getByRole("button", { name: /close/i }))
    expect(trigger).toHaveFocus()
  })
})
