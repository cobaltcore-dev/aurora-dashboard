import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { ShareServerWithDetails } from "@/server/SharedFileSystem/types/shareServer"
import { ShareServerDetailsView } from "./ShareServerDetailsView"

const fullServer: ShareServerWithDetails = {
  id: "srv-123",
  status: "active",
  host: "host@backend#pool",
  share_network_id: "net-1",
  share_network_name: "prod-share-network",
  share_network_subnet_id: "subnet-9",
  identifier: "backend-ident",
  task_state: "migration_success",
  source_share_server_id: "srv-source",
  is_auto_deletable: true,
  security_service_update_support: false,
  created_at: "2024-01-15T10:30:00Z",
  updated_at: "2024-01-16T12:00:00Z",
}

const renderView = (shareServer: ShareServerWithDetails) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ShareServerDetailsView shareServer={shareServer} />
      </PortalProvider>
    </I18nProvider>
  )

describe("ShareServerDetailsView", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
  })

  it("renders every label and value", () => {
    renderView(fullServer)

    for (const label of [
      "ID",
      "Status",
      "Host",
      "Share Network",
      "Share Network Subnet ID",
      "Backend Identifier",
      "Task State",
      "Source Share Server ID",
      "Auto-Deletable",
      "Security Service Update Support",
      "Created",
      "Updated",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.queryByText("General Share Server Data")).not.toBeInTheDocument()
    expect(screen.getByText("srv-123")).toBeInTheDocument()
    expect(screen.getByText("host@backend#pool")).toBeInTheDocument()
    expect(screen.getByText("subnet-9")).toBeInTheDocument()
    expect(screen.getByText("backend-ident")).toBeInTheDocument()
    expect(screen.getByText("migration_success")).toBeInTheDocument()
    expect(screen.getByText("srv-source")).toBeInTheDocument()
    expect(screen.getByText(/1\/15\/2024/)).toBeInTheDocument()
    expect(screen.getByText(/1\/16\/2024/)).toBeInTheDocument()
  })

  it("renders the share network name with its ID beneath", () => {
    renderView(fullServer)

    expect(screen.getByText("prod-share-network")).toBeInTheDocument()
    expect(screen.getByText("net-1")).toBeInTheDocument()
  })

  it("renders Yes and No for the booleans", () => {
    renderView(fullServer)

    expect(screen.getByText("Yes")).toBeInTheDocument()
    expect(screen.getByText("No")).toBeInTheDocument()
  })

  it("renders - - for every missing value, including missing booleans", () => {
    renderView({ id: "srv-123" })

    // Everything but ID and Status (the status label has its own empty value) is missing
    expect(screen.getAllByText("- -").length).toBeGreaterThanOrEqual(10)
    expect(screen.queryByText("Yes")).not.toBeInTheDocument()
    expect(screen.queryByText("No")).not.toBeInTheDocument()
  })

  it("renders one list without backend rows when backend_details is absent", () => {
    const { container } = renderView(fullServer)

    expect(container.querySelectorAll("dl")).toHaveLength(1)
    expect(screen.queryByText("Backend Details")).not.toBeInTheDocument()
  })

  it("appends backend details to the end of the same list, without a heading", () => {
    const withBackendDetails: ShareServerWithDetails = {
      ...fullServer,
      backend_details: { server_ip: "10.0.0.5", driver_version: "2.1.0" },
    }
    const { container } = renderView(withBackendDetails)

    expect(container.querySelectorAll("dl")).toHaveLength(1)
    expect(screen.queryByText("Backend Details")).not.toBeInTheDocument()
    const terms = Array.from(container.querySelectorAll("dt"), (dt) => dt.textContent)
    expect(terms.slice(-3)).toEqual(["Updated", "server_ip", "driver_version"])
    expect(screen.getByText("server_ip")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.5")).toBeInTheDocument()
    expect(screen.getByText("driver_version")).toBeInTheDocument()
    expect(screen.getByText("2.1.0")).toBeInTheDocument()
  })

  it("renders backend details with JSON-stringified values for non-string values", () => {
    const withBackendDetails: ShareServerWithDetails = {
      ...fullServer,
      backend_details: { config: { nested: true }, count: 42 },
    }
    renderView(withBackendDetails)

    expect(screen.getByText("config")).toBeInTheDocument()
    expect(screen.getByText('{"nested":true}')).toBeInTheDocument()
    expect(screen.getByText("count")).toBeInTheDocument()
    expect(screen.getByText("42")).toBeInTheDocument()
  })

  it("filters out null and undefined values from backend details", () => {
    const withBackendDetails: ShareServerWithDetails = {
      ...fullServer,
      backend_details: { server_ip: "10.0.0.5", null_field: null, empty_field: undefined, valid: "yes" },
    }
    renderView(withBackendDetails)

    expect(screen.getByText("server_ip")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.5")).toBeInTheDocument()
    expect(screen.getByText("valid")).toBeInTheDocument()
    expect(screen.getByText("yes")).toBeInTheDocument()
    // null and undefined values should be filtered out
    expect(screen.queryByText("null_field")).not.toBeInTheDocument()
    expect(screen.queryByText("empty_field")).not.toBeInTheDocument()
    expect(screen.queryByText("null")).not.toBeInTheDocument()
  })

  it("adds no backend rows when all values are null", () => {
    const withBackendDetails: ShareServerWithDetails = {
      ...fullServer,
      backend_details: { null_field: null, another_null: null },
    }
    const { container } = renderView(withBackendDetails)

    expect(container.querySelectorAll("dt")[container.querySelectorAll("dt").length - 1]).toHaveTextContent("Updated")
    expect(screen.queryByText("null_field")).not.toBeInTheDocument()
    expect(screen.queryByText("another_null")).not.toBeInTheDocument()
  })
})
