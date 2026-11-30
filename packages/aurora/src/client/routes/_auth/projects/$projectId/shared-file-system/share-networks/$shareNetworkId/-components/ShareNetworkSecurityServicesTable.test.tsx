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
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in...</div> })
)

const mockNavigate = vi.fn()

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  Link: ({ to, params, children }: { to: string; params: Record<string, string>; children: React.ReactNode }) => (
    <a href={Object.entries(params).reduce((href, [key, value]) => href.replace(`$${key}`, value), to)}>{children}</a>
  ),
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
  canList?: boolean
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
          canList={props.canList ?? true}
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

  it("renders the 2 column headers in the correct order", () => {
    renderComponent({})

    const headers = screen.getAllByRole("columnheader")
    expect(headers).toHaveLength(2)
    expect(headers[0]).toHaveTextContent("Name / ID")
    expect(headers[1]).toHaveTextContent("Type")
  })

  it("renders Access Denied when canList is false", () => {
    renderComponent({ canList: false })

    expect(screen.getByText("Access Denied")).toBeInTheDocument()
    expect(
      screen.getByText("You don't have permission to view the security services of this share network.")
    ).toBeInTheDocument()
  })

  it("renders Access Denied on FORBIDDEN error even with data", () => {
    const error = { data: { code: "FORBIDDEN" } }
    renderComponent({ error, securityServices: [mockSecurityService] })

    expect(screen.getByText("Access Denied")).toBeInTheDocument()
    expect(screen.queryByText("My Security Service")).not.toBeInTheDocument()
  })

  it("renders loading state", () => {
    renderComponent({ isLoading: true })

    expect(screen.getByText("Loading Security Services...")).toBeInTheDocument()
  })

  it("redirects to Sign-in on UNAUTHORIZED, without Try Again", () => {
    const error = { data: { code: "UNAUTHORIZED" } }
    renderComponent({ error })

    expect(screen.getByText("Redirecting to Sign-in...")).toBeInTheDocument()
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

  it("renders type as Active Directory for active_directory", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    expect(screen.getByText("Active Directory")).toBeInTheDocument()
  })

  it("renders an unknown type as-is", () => {
    const unknownService = { ...mockSecurityService, type: "unknown_type" }
    renderComponent({ securityServices: [unknownService] })

    expect(screen.getByText("unknown_type")).toBeInTheDocument()
  })

  it("links only the name to the security service detail; the row is not clickable (cross-link)", async () => {
    const user = userEvent.setup()
    renderComponent({ securityServices: [mockSecurityService] })

    expect(screen.getByRole("link", { name: "My Security Service" })).toHaveAttribute(
      "href",
      "/projects/proj-1/shared-file-system/share-networks/net-1/security-services/sec-123"
    )

    await user.click(screen.getByTestId("share-network-security-service-row-sec-123"))
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it("keeps the share in the path when the share network was opened from a share", () => {
    renderComponent({ viaShareId: "share-1", securityServices: [mockSecurityService] })

    expect(screen.getByRole("link", { name: "My Security Service" })).toHaveAttribute(
      "href",
      "/projects/proj-1/shared-file-system/shares/share-1/share-network/net-1/security-services/sec-123"
    )
  })

  it("shows - - for a missing name and links the ID line instead", () => {
    renderComponent({ securityServices: [{ ...mockSecurityService, name: null }] })

    expect(screen.getByText("- -")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "sec-123" })).toHaveAttribute(
      "href",
      "/projects/proj-1/shared-file-system/share-networks/net-1/security-services/sec-123"
    )
  })

  it("has no row menu (cross-link sub-table, as on the volume detail)", () => {
    renderComponent({ securityServices: [mockSecurityService] })

    const row = screen.getByTestId("share-network-security-service-row-sec-123")
    expect(within(row).queryByRole("button", { name: /more/i })).not.toBeInTheDocument()
  })
})
