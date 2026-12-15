import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import { ShareServerDetail } from "./ShareServerDetail"

const mockSetBreadcrumb = vi.fn()

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getShareServerById: { useQuery: vi.fn() },
    },
  },
}))

vi.mock("@/client/hooks/useSetBreadcrumb", () => ({
  useSetBreadcrumb: (...args: unknown[]) => mockSetBreadcrumb(...args),
}))

vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

vi.mock("./ShareServerDetailsView", () => ({
  ShareServerDetailsView: ({ shareServer }: { shareServer: { host?: string } }) => (
    <div data-testid="share-server-details-view">{shareServer.host}</div>
  ),
}))

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError",
  () => ({
    SharedFileSystemDetailLoadError: ({
      error,
      notFoundTitle,
      forbiddenDescription,
      errorTitle,
    }: {
      error: { data?: { code?: string } }
      notFoundTitle: string
      forbiddenDescription: string
      errorTitle: string
    }) => (
      <div>
        {error?.data?.code === "NOT_FOUND"
          ? notFoundTitle
          : error?.data?.code === "FORBIDDEN"
            ? forbiddenDescription
            : errorTitle}
      </div>
    ),
  })
)

const mockQuery = (value: object) =>
  vi.mocked(trpcReact.sharedFileSystem.getShareServerById.useQuery).mockReturnValue({
    refetch: vi.fn(),
    ...value,
  } as never)

const renderComponent = () =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareServerDetail projectId="proj-1" shareNetworkId="net-1" shareServerId="srv-1" routeId="route-id" />
    </I18nProvider>
  )

describe("ShareServerDetail", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("queries the share server by ID and sets the crumb to it", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-1", host: "h1" } })
    renderComponent()

    expect(trpcReact.sharedFileSystem.getShareServerById.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareServerId: "srv-1" },
      { retry: false }
    )
    expect(mockSetBreadcrumb).toHaveBeenCalledWith("route-id", "srv-1")
  })

  it("renders the header and the details on success", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-1", host: "h1" } })
    renderComponent()

    expect(screen.getByRole("heading", { name: "srv-1" })).toBeInTheDocument()
    expect(screen.getByTestId("share-server-details-view")).toHaveTextContent("h1")
  })

  it("shows a loading state while loading, and still sets the crumb", () => {
    mockQuery({ status: "pending" })
    renderComponent()

    expect(screen.getByText("Loading Share Server Details…")).toBeInTheDocument()
    expect(mockSetBreadcrumb).toHaveBeenCalledWith("route-id", "srv-1")
  })

  it("shows Share Server Not Found on a NOT_FOUND error", () => {
    mockQuery({ status: "error", error: { data: { code: "NOT_FOUND" } } })
    renderComponent()

    expect(screen.getByText("Share Server Not Found")).toBeInTheDocument()
  })

  it("shows the permission text on a FORBIDDEN error", () => {
    mockQuery({ status: "error", error: { data: { code: "FORBIDDEN" } } })
    renderComponent()

    expect(screen.getByText("You do not have the required permissions to view this share server.")).toBeInTheDocument()
  })

  it("shows the generic error on any other error", () => {
    mockQuery({ status: "error", error: { data: { code: "INTERNAL_SERVER_ERROR" } } })
    renderComponent()

    expect(screen.getByText("Error Loading Share Server")).toBeInTheDocument()
  })

  it("shows Share Server Not Found when the server belongs to another share network", () => {
    mockQuery({ status: "success", data: { id: "srv-1", share_network_id: "net-2", host: "h1" } })
    renderComponent()

    expect(screen.getByText("Share Server Not Found")).toBeInTheDocument()
    expect(screen.queryByTestId("share-server-details-view")).not.toBeInTheDocument()
  })
})
