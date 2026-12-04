import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { ShareNetworkSecurityServicesTable } from "./ShareNetworkSecurityServicesTable"

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

const mockNavigate = vi.fn()

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock("@/client/hooks", () => ({
  useProjectId: () => "proj-1",
}))

const mockSecurityService: SecurityService = {
  id: "sec-123",
  name: "My Security Service",
  type: "active_directory",
  status: "new",
  project_id: null,
  user: null,
  dns_ip: null,
  ou: null,
  domain: null,
  server: null,
  description: null,
  created_at: null,
  updated_at: null,
}

const renderComponent = (props: {
  viaShareId?: string
  securityServices?: SecurityService[]
  isLoading?: boolean
  error?: { message?: string; data?: { code?: string } | null } | null
  canListSecurityServices?: boolean
  onRetry?: () => void
}) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ShareNetworkSecurityServicesTable
          shareNetworkId="net-1"
          viaShareId={props.viaShareId}
          securityServices={props.securityServices ?? []}
          isLoading={props.isLoading ?? false}
          error={props.error ?? null}
          canListSecurityServices={props.canListSecurityServices ?? true}
          onRetry={props.onRetry ?? vi.fn()}
        />
      </PortalProvider>
    </I18nProvider>
  )

describe("ShareNetworkSecurityServicesTable", () => {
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
    expect(headers).toHaveLength(7)
    expect(headers[0]).toHaveTextContent("Status")
    expect(headers[1]).toHaveTextContent("Name / ID")
    expect(headers[2]).toHaveTextContent("Type")
    expect(headers[3]).toHaveTextContent("DNS IP")
    expect(headers[4]).toHaveTextContent("Server")
    expect(headers[5]).toHaveTextContent("Created")
    expect(headers[6]).toHaveTextContent("")
  })

  it("renders Insufficient Permissions when canListSecurityServices is false", () => {
    renderComponent({ canListSecurityServices: false })

    expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
    expect(
      screen.getByText("You do not have the required permissions to view the security services of this share network.")
    ).toBeInTheDocument()
  })

  it("renders Insufficient Permissions on FORBIDDEN error even with data", () => {
    const error = { data: { code: "FORBIDDEN" } }
    renderComponent({ error, securityServices: [mockSecurityService] })

    expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
    expect(screen.queryByText("My Security Service")).not.toBeInTheDocument()
  })

  it("renders loading state", () => {
    renderComponent({ isLoading: true })

    expect(screen.getByText("Loading Security Services…")).toBeInTheDocument()
  })

  it("redirects to Sign-in on UNAUTHORIZED, without Try Again", () => {
    const error = { data: { code: "UNAUTHORIZED" } }
    renderComponent({ error })

    expect(screen.getByText("Redirecting to Sign-in…")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
  })

  it("renders error state with Try Again button", async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    const error = { message: "Network error", data: { code: "INTERNAL_SERVER_ERROR" } }

    renderComponent({ error, onRetry })

    expect(screen.getByText("Failed to Load Security Services")).toBeInTheDocument()
    expect(screen.getByText("The security services could not be loaded.")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it("does not render raw error.message", () => {
    const error = { message: "boom", data: { code: "INTERNAL_SERVER_ERROR" } }
    renderComponent({ error })

    expect(screen.queryByText("boom")).not.toBeInTheDocument()
  })

  it("renders empty state when no services", () => {
    renderComponent({ securityServices: [] })

    expect(screen.getByText("No Security Services")).toBeInTheDocument()
    expect(screen.getByText("This share network has no security services.")).toBeInTheDocument()
  })

  it("renders a security service with name and type", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    expect(screen.getByText("My Security Service")).toBeInTheDocument()
    expect(screen.getByText("sec-123")).toBeInTheDocument()
    expect(screen.getByText("Active Directory")).toBeInTheDocument()
  })

  it("shows the same columns as the Security Services list: status, DNS IP, server and created", () => {
    renderComponent({
      securityServices: [
        { ...mockSecurityService, dns_ip: "10.0.0.53", server: "ad.example.com", created_at: "2024-01-15T10:30:00Z" },
      ],
    })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[0]).toHaveTextContent(/new/i)
    expect(cells[3]).toHaveTextContent("10.0.0.53")
    expect(cells[4]).toHaveTextContent("ad.example.com")
    expect(cells[5]).not.toHaveTextContent("- -")
  })

  it("shows - - for a missing DNS IP, server and created", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[3]).toHaveTextContent("- -")
    expect(cells[4]).toHaveTextContent("- -")
    expect(cells[5]).toHaveTextContent("- -")
  })

  it("renders type as Active Directory for active_directory", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    expect(screen.getByText("Active Directory")).toBeInTheDocument()
  })

  it("renders an unknown type as-is", () => {
    const unknownService = { ...mockSecurityService, type: "unknown_type" }
    renderComponent({ securityServices: [unknownService] })

    expect(screen.getByText("unknown_type")).toBeInTheDocument()
  })

  const canonicalNavigation = {
    to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId",
    params: { projectId: "proj-1", shareNetworkId: "net-1", securityServiceId: "sec-123" },
  }

  it("has no links in the row; the name is plain text", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    const row = screen.getByTestId("share-network-security-service-row-sec-123")
    expect(within(row).queryByRole("link")).not.toBeInTheDocument()
  })

  it("navigates to the security service detail under this share network when the row is clicked", async () => {
    const user = userEvent.setup()
    renderComponent({ securityServices: [mockSecurityService] })

    await user.click(screen.getByText("My Security Service"))

    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })

  it("keeps the share in the path when the share network was opened from a share", async () => {
    const user = userEvent.setup()
    renderComponent({ viaShareId: "share-1", securityServices: [mockSecurityService] })

    await user.click(screen.getByText("My Security Service"))

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId",
      params: { projectId: "proj-1", shareId: "share-1", shareNetworkId: "net-1", securityServiceId: "sec-123" },
    })
  })

  it("shows - - for a missing name, with the ID beneath", () => {
    renderComponent({ securityServices: [{ ...mockSecurityService, name: null }] })

    const nameCell = screen.getAllByRole("gridcell")[1]
    expect(nameCell).toHaveTextContent("- -")
    expect(nameCell).toHaveTextContent("sec-123")
  })

  it("has a row menu with exactly one item, Show Details, that opens the security service detail", async () => {
    const user = userEvent.setup()
    renderComponent({ securityServices: [mockSecurityService] })

    const buttons = screen.getByTestId("share-network-security-service-row-sec-123").querySelectorAll("button")
    await user.click(buttons[buttons.length - 1])
    expect(mockNavigate).not.toHaveBeenCalled()

    const menuItems = await screen.findAllByRole("menuitem")
    expect(menuItems).toHaveLength(1)
    expect(menuItems[0]).toHaveTextContent("Show Details")

    await user.click(menuItems[0])
    expect(mockNavigate).toHaveBeenCalledTimes(1)
    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })
})
