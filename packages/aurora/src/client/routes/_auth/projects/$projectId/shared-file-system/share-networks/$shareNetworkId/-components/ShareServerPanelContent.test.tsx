import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import { ShareServerPanelContent } from "./ShareServerPanelContent"

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getShareServerById: { useQuery: vi.fn() },
    },
  },
}))

vi.mock("@/client/hooks/useProjectId", () => ({ useProjectId: () => "proj-1" }))

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

vi.mock("./ShareServerDetailsView", () => ({
  ShareServerDetailsView: ({ shareServer }: { shareServer: { host?: string } }) => (
    <div data-testid="share-server-details-view">{shareServer.host}</div>
  ),
}))

const mockQuery = (value: object) =>
  vi.mocked(trpcReact.sharedFileSystem.getShareServerById.useQuery).mockReturnValue({
    refetch: vi.fn(),
    ...value,
  } as never)

const renderComponent = () =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareServerPanelContent projectId="proj-1" shareNetworkId="net-1" shareServerId="srv-1" />
    </I18nProvider>
  )

describe("ShareServerPanelContent", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("queries the share server by ID", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-1", host: "h1" } })
    renderComponent()

    expect(trpcReact.sharedFileSystem.getShareServerById.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareServerId: "srv-1" },
      { retry: false }
    )
  })

  it("renders the details on success", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-1", host: "h1" } })
    renderComponent()

    expect(screen.getByTestId("share-server-details-view")).toHaveTextContent("h1")
  })

  it("shows a loading state while loading", () => {
    mockQuery({ status: "pending" })
    renderComponent()

    expect(screen.getByText("Loading Share Server Details…")).toBeInTheDocument()
  })

  it("shows Share Server Not Found on a NOT_FOUND error", () => {
    mockQuery({ status: "error", error: { data: { code: "NOT_FOUND" } } })
    renderComponent()

    expect(screen.getByText("Share Server Not Found")).toBeInTheDocument()
  })

  it("shows the Insufficient Permissions message on a FORBIDDEN error", () => {
    mockQuery({ status: "error", error: { data: { code: "FORBIDDEN" } } })
    renderComponent()

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()

    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(screen.getByText("You do not have the required permissions to view this share server.")).toBeInTheDocument()
  })

  it("shows the generic error with Try Again on any other error", async () => {
    const refetch = vi.fn()
    mockQuery({ status: "error", error: { data: { code: "INTERNAL_SERVER_ERROR" } }, refetch })
    renderComponent()

    expect(screen.getByText("Error Loading Share Server")).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
    expect(refetch).toHaveBeenCalledOnce()
  })

  it("shows Share Server Not Found when the server belongs to another share network", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-2", host: "h1" } })
    renderComponent()

    expect(screen.getByText("Share Server Not Found")).toBeInTheDocument()
    expect(screen.queryByTestId("share-server-details-view")).not.toBeInTheDocument()
  })
})
