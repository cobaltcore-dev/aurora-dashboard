import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { ShareReplica } from "@/server/SharedFileSystem/types/share"
import { ShareReplicasTable } from "./ShareReplicasTable"

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

const mockReplicaFull: ShareReplica = {
  id: "replica-123",
  status: "available",
  replica_state: "active",
  availability_zone: "az1",
  created_at: "2024-01-15T10:30:00Z",
  updated_at: null,
  share_id: null,
}

const mockReplicaMinimal: ShareReplica = {
  id: "replica-456",
  status: null,
  replica_state: null,
  availability_zone: null,
  created_at: null,
  updated_at: null,
  share_id: null,
}

const renderComponent = (props: {
  replicas?: ShareReplica[]
  isLoading?: boolean
  error?: { message?: string; data?: { code?: string } | null } | null
  canListReplicas?: boolean
  onRetry?: () => void
}) =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareReplicasTable
        replicas={props.replicas ?? []}
        isLoading={props.isLoading ?? false}
        error={props.error ?? null}
        canListReplicas={props.canListReplicas ?? true}
        onRetry={props.onRetry ?? vi.fn()}
      />
    </I18nProvider>
  )

describe("ShareReplicasTable", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders the 5 column headers in the correct order", () => {
    renderComponent({ replicas: [] })

    const headers = screen.getAllByRole("columnheader")
    expect(headers).toHaveLength(5)
    expect(headers[0]).toHaveTextContent("Status")
    expect(headers[1]).toHaveTextContent("ID")
    expect(headers[2]).toHaveTextContent("Replica State")
    expect(headers[3]).toHaveTextContent("Availability Zone")
    expect(headers[4]).toHaveTextContent("Created")
  })

  it("renders a replica with all fields", () => {
    renderComponent({ replicas: [mockReplicaFull] })

    expect(screen.getByText("replica-123")).toBeInTheDocument()

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("Active") // replica state label
    expect(cells[0]).toHaveTextContent("available")
    expect(cells[3]).toHaveTextContent("az1")
    expect(cells[4]).toHaveTextContent("1/15/2024")
  })

  it("renders In Sync for in_sync replica state", () => {
    const replica = { ...mockReplicaFull, replica_state: "in_sync" }
    renderComponent({ replicas: [replica] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("In Sync")
  })

  it("renders Out of Sync for out_of_sync replica state", () => {
    const replica = { ...mockReplicaFull, replica_state: "out_of_sync" }
    renderComponent({ replicas: [replica] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("Out of Sync")
  })

  it("renders Error for error replica state", () => {
    const replica = { ...mockReplicaFull, replica_state: "error" }
    renderComponent({ replicas: [replica] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("Error")
  })

  it("falls back to StatusLabel for unknown replica state", () => {
    const replica = { ...mockReplicaFull, replica_state: "unknown_state" }
    renderComponent({ replicas: [replica] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("unknown_state")
  })

  it("renders - - for missing fields", () => {
    renderComponent({ replicas: [mockReplicaMinimal] })

    const cells = screen.getAllByRole("gridcell")
    expect(cells[2]).toHaveTextContent("- -") // replica state
    expect(cells[0]).toHaveTextContent("- -") // status
    expect(cells[3]).toHaveTextContent("- -") // availability zone
    expect(cells[4]).toHaveTextContent("- -") // created
  })

  it("sorts replicas by replica state rank with error first", () => {
    const replicas: ShareReplica[] = [
      { ...mockReplicaMinimal, id: "replica-1", replica_state: "active" },
      { ...mockReplicaMinimal, id: "replica-2", replica_state: "error" },
      { ...mockReplicaMinimal, id: "replica-3", replica_state: "in_sync" },
    ]

    renderComponent({ replicas })

    const cells = screen.getAllByRole("gridcell")
    // First data row should be error replica
    expect(cells[1]).toHaveTextContent("replica-2")
  })

  it("renders rows without links or row actions (replicas have no detail route)", () => {
    renderComponent({ replicas: [mockReplicaFull] })

    const row = screen.getAllByRole("row")[1] // Skip header
    expect(within(row).queryByRole("link")).not.toBeInTheDocument()
    // The only button in a row is the ID's copy icon
    expect(within(row).queryByRole("button", { name: /details|more/i })).not.toBeInTheDocument()
  })

  it("renders loading state", () => {
    renderComponent({ isLoading: true })

    expect(screen.getByText("Loading Replicas…")).toBeInTheDocument()
  })

  it("renders empty state", () => {
    renderComponent({ replicas: [] })

    expect(screen.getByText("No Replicas for This Share")).toBeInTheDocument()
    expect(screen.getByText("This share has no replicas.")).toBeInTheDocument()
  })

  it("renders generic error with Try Again button", async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    renderComponent({
      error: { message: "Network error" },
      onRetry,
    })

    expect(screen.getByText("Failed to Load Replicas")).toBeInTheDocument()
    expect(screen.getByText("The replicas could not be loaded.")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it("renders FORBIDDEN error from server", () => {
    renderComponent({
      error: { data: { code: "FORBIDDEN" } },
    })

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(
      screen.getByText("You do not have the required permissions to view the replicas of this share.")
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
  })

  it("renders Insufficient Permissions when canListReplicas is false", () => {
    renderComponent({
      canListReplicas: false,
    })

    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")

    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(
      screen.getByText("You do not have the required permissions to view the replicas of this share.")
    ).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
  })

  it("redirects to Sign-in on UNAUTHORIZED, without Try Again", () => {
    renderComponent({
      error: { data: { code: "UNAUTHORIZED" } },
    })

    expect(screen.getByText("Redirecting to Sign-in…")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
  })
})
