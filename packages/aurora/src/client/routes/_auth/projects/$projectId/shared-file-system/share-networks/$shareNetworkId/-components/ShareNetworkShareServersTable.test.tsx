import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { ShareServer } from "@/server/SharedFileSystem/types/shareServer"
import { ShareNetworkShareServersTable } from "./ShareNetworkShareServersTable"

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

const mockOpenShareServer = vi.fn()

const mockShareServer: ShareServer = {
  id: "srv-123",
  status: "active",
  host: null,
  share_network_subnet_id: null,
  updated_at: null,
}

const renderComponent = (props: {
  shareServers?: ShareServer[]
  isLoading?: boolean
  error?: { message?: string; data?: { code?: string } | null } | null
  canListShareServers?: boolean
  onRetry?: () => void
}) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ShareNetworkShareServersTable
          onOpenShareServer={mockOpenShareServer}
          shareServers={props.shareServers ?? []}
          isLoading={props.isLoading ?? false}
          error={props.error ?? null}
          canListShareServers={props.canListShareServers ?? true}
          onRetry={props.onRetry ?? vi.fn()}
        />
      </PortalProvider>
    </I18nProvider>
  )

describe("ShareNetworkShareServersTable", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders the column headers in the correct order, with an empty one for the row menu", () => {
    renderComponent({})

    const headers = screen.getAllByRole("columnheader")
    expect(headers).toHaveLength(6)
    expect(headers[0]).toHaveTextContent("Status")
    expect(headers[1]).toHaveTextContent("ID")
    expect(headers[2]).toHaveTextContent("Host")
    expect(headers[3]).toHaveTextContent("Share Network Subnet ID")
    expect(headers[4]).toHaveTextContent("Updated")
    expect(headers[5]).toHaveTextContent("")
  })

  it("renders Insufficient Permissions when canListShareServers is false", () => {
    renderComponent({ canListShareServers: false })

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(
      screen.getByText("You do not have the required permissions to view the share servers of this share network.")
    ).toBeInTheDocument()
  })

  it("renders Insufficient Permissions on FORBIDDEN error even with data", () => {
    renderComponent({ error: { data: { code: "FORBIDDEN" } }, shareServers: [mockShareServer] })

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(screen.queryByText("srv-123")).not.toBeInTheDocument()
  })

  it("renders loading state", () => {
    renderComponent({ isLoading: true })

    expect(screen.getByText("Loading Share Servers…")).toBeInTheDocument()
  })

  it("redirects to Sign-in on UNAUTHORIZED, without Try Again", () => {
    renderComponent({ error: { data: { code: "UNAUTHORIZED" } } })

    expect(screen.getByText("Redirecting to Sign-in…")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
  })

  it("renders error state with Try Again button and no raw error message", async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    renderComponent({ error: { message: "boom", data: { code: "INTERNAL_SERVER_ERROR" } }, onRetry })

    expect(screen.getByText("Failed to Load Share Servers")).toBeInTheDocument()
    expect(screen.getByText("The share servers could not be loaded.")).toBeInTheDocument()
    expect(screen.queryByText("boom")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it("renders empty state when there are no share servers", () => {
    renderComponent({ shareServers: [] })

    expect(screen.getByText("No Share Servers")).toBeInTheDocument()
    expect(screen.getByText("This share network has no share servers.")).toBeInTheDocument()
  })

  it("renders status, ID, host, subnet ID and updated", () => {
    renderComponent({
      shareServers: [
        {
          ...mockShareServer,
          host: "host@backend#pool",
          share_network_subnet_id: "subnet-9",
          updated_at: "2024-01-15T10:30:00Z",
        },
      ],
    })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[0]).toHaveTextContent(/active/i)
    expect(cells[1]).toHaveTextContent("srv-123")
    expect(cells[2]).toHaveTextContent("host@backend#pool")
    expect(cells[3]).toHaveTextContent("subnet-9")
    expect(cells[4]).not.toHaveTextContent("- -")
  })

  it("shows - - for a missing host, subnet ID and updated", () => {
    renderComponent({ shareServers: [mockShareServer] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("- -")
    expect(cells[3]).toHaveTextContent("- -")
    expect(cells[4]).toHaveTextContent("- -")
  })

  it("lists error servers first", () => {
    renderComponent({
      shareServers: [
        { ...mockShareServer, id: "srv-active", status: "active" },
        { ...mockShareServer, id: "srv-error", status: "error" },
      ],
    })

    const rows = screen.getAllByTestId(/^share-network-share-server-row-/)
    expect(rows[0]).toHaveAttribute("data-testid", "share-network-share-server-row-srv-error")
    expect(rows[1]).toHaveAttribute("data-testid", "share-network-share-server-row-srv-active")
  })

  it("has no links in the row", () => {
    renderComponent({ shareServers: [mockShareServer] })

    const row = screen.getByTestId("share-network-share-server-row-srv-123")
    expect(within(row).queryByRole("link")).not.toBeInTheDocument()
  })

  it("opens the share server detail Panel when the row is clicked", async () => {
    const user = userEvent.setup()
    renderComponent({ shareServers: [mockShareServer] })

    await user.click(screen.getByTestId("share-network-share-server-row-srv-123"))

    expect(mockOpenShareServer).toHaveBeenCalledWith("srv-123")
  })

  it("has a row menu with exactly one item, Show Details, that opens the share server detail Panel", async () => {
    const user = userEvent.setup()
    renderComponent({ shareServers: [mockShareServer] })

    const buttons = screen.getByTestId("share-network-share-server-row-srv-123").querySelectorAll("button")
    await user.click(buttons[buttons.length - 1])
    expect(mockOpenShareServer).not.toHaveBeenCalled()

    const menuItems = await screen.findAllByRole("menuitem")
    expect(menuItems).toHaveLength(1)
    expect(menuItems[0]).toHaveTextContent("Show Details")

    await user.click(menuItems[0])
    expect(mockOpenShareServer).toHaveBeenCalledTimes(1)
    expect(mockOpenShareServer).toHaveBeenCalledWith("srv-123")
  })
})
