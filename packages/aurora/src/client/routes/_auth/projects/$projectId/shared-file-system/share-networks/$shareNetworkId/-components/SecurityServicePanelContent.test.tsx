import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { SecurityServicePanelContent } from "./SecurityServicePanelContent"

const { mockDetailQuery, mockListQuery, mockPermissions } = vi.hoisted(() => ({
  mockDetailQuery: vi.fn(),
  mockListQuery: vi.fn(),
  mockPermissions: vi.fn(),
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getSecurityServiceById: { useQuery: mockDetailQuery },
      listSecurityServices: { useQuery: mockListQuery },
    },
  },
}))

vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => mockPermissions(),
}))

vi.mock("@/client/hooks/useProjectId", () => ({ useProjectId: () => "proj-1" }))

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetailsView",
  () => ({
    SecurityServiceDetailsView: ({
      securityService,
      variant,
    }: {
      securityService: { id: string }
      variant?: string
    }) => (
      <div data-testid="security-service-details-view" data-variant={variant}>
        {securityService.id}
      </div>
    ),
  })
)

const detailRefetch = vi.fn()
const listRefetch = vi.fn()

const detail = (value: object) => mockDetailQuery.mockReturnValue({ refetch: detailRefetch, ...value })
const list = (value: object) => mockListQuery.mockReturnValue({ refetch: listRefetch, ...value })
const error = (code: string) => ({ status: "error", error: { data: { code } }, data: undefined })

const renderComponent = () =>
  render(
    <I18nProvider i18n={i18n}>
      <SecurityServicePanelContent projectId="proj-1" shareNetworkId="sn-1" securityServiceId="sec-1" />
    </I18nProvider>
  )

describe("SecurityServicePanelContent", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockPermissions.mockReturnValue({ isPending: false, canReadSecurityServices: true, canListSecurityServices: true })
    detail({ status: "success", data: { id: "sec-1", name: "corp-ldap" } })
    list({ status: "success", data: [{ id: "sec-1" }, { id: "sec-2" }] })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("shows a loading state while permissions are pending", () => {
    mockPermissions.mockReturnValue({ isPending: true })
    renderComponent()
    expect(screen.getByText("Loading Security Service Details…")).toBeInTheDocument()
  })

  it("shows an error Status without read permission and does not query the detail", () => {
    mockPermissions.mockReturnValue({ isPending: false, canReadSecurityServices: false, canListSecurityServices: true })
    renderComponent()

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()

    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(screen.queryByTestId("security-service-details-view")).not.toBeInTheDocument()
    expect(mockDetailQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", securityServiceId: "sec-1" },
      { retry: false, enabled: false }
    )
  })

  it("queries the list of the share network with the list permission", () => {
    renderComponent()
    expect(mockListQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "sn-1" },
      { retry: false, enabled: true }
    )
  })

  it("shows a loading state while the detail loads", () => {
    detail({ status: "pending", data: undefined })
    renderComponent()
    expect(screen.getByText("Loading Security Service Details…")).toBeInTheDocument()
  })

  it("shows Not Found for a detail 404", () => {
    detail(error("NOT_FOUND"))
    renderComponent()
    expect(screen.getByText("Security Service Not Found")).toBeInTheDocument()
  })

  it("shows Insufficient Permissions for a detail 403", () => {
    detail(error("FORBIDDEN"))
    renderComponent()
    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")
    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
  })

  it("offers Try Again for a generic error and refetches the detail", async () => {
    detail(error("INTERNAL_SERVER_ERROR"))
    renderComponent()

    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
    expect(detailRefetch).toHaveBeenCalled()
  })

  it("shows Not Found for a service that is not on this share network", () => {
    list({ status: "success", data: [{ id: "sec-2" }] })
    renderComponent()
    expect(screen.getByText("Security Service Not Found")).toBeInTheDocument()
    expect(screen.queryByTestId("security-service-details-view")).not.toBeInTheDocument()
  })

  it("shows Not Found when the relation can't be confirmed without the list permission", () => {
    mockPermissions.mockReturnValue({ isPending: false, canReadSecurityServices: true, canListSecurityServices: false })
    renderComponent()
    expect(screen.getByText("Security Service Not Found")).toBeInTheDocument()
    expect(screen.queryByTestId("security-service-details-view")).not.toBeInTheDocument()
  })

  it("shows Not Found when the list is forbidden", () => {
    list(error("FORBIDDEN"))
    renderComponent()
    expect(screen.getByText("Security Service Not Found")).toBeInTheDocument()
  })

  it("offers Try Again for another list error and refetches the list", async () => {
    list(error("INTERNAL_SERVER_ERROR"))
    renderComponent()

    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
    expect(listRefetch).toHaveBeenCalled()
  })

  it("shows a loading state while the list loads", () => {
    list({ status: "pending", data: undefined })
    renderComponent()
    expect(screen.getByText("Loading Security Service Details…")).toBeInTheDocument()
  })

  it("renders the panel variant of the details view for a related service", () => {
    renderComponent()
    const view = screen.getByTestId("security-service-details-view")
    expect(view).toHaveTextContent("sec-1")
    expect(view).toHaveAttribute("data-variant", "panel")
  })
})
