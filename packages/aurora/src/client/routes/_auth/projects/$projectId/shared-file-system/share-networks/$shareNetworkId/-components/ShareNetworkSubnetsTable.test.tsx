import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { ShareNetworkSubnet } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkSubnetsTable } from "./ShareNetworkSubnetsTable"

const mockNavigate = vi.fn()

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock("@/client/hooks", () => ({
  useProjectId: () => "proj-1",
}))

const mockSubnetFull: ShareNetworkSubnet = {
  id: "sub-123",
  availability_zone: "az1",
  cidr: "10.0.0.0/24",
  ip_version: 4,
  gateway: "10.0.0.1",
  network_type: "vxlan",
  mtu: 1500,
  segmentation_id: 1001,
  neutron_net_id: "net-456",
  neutron_subnet_id: "subnet-789",
  created_at: "2024-01-15T10:30:00Z",
  updated_at: null,
}

const canonicalNavigation = {
  to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/subnets/$subnetId",
  params: { projectId: "proj-1", shareNetworkId: "sn-1", subnetId: "sub-123" },
}

const renderComponent = (subnets: ShareNetworkSubnet[] = [mockSubnetFull], viaShareId?: string) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ShareNetworkSubnetsTable shareNetworkId="sn-1" viaShareId={viaShareId} subnets={subnets} />
      </PortalProvider>
    </I18nProvider>
  )

describe("ShareNetworkSubnetsTable", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders the column headers in the correct order, with an empty one for the row menu", () => {
    renderComponent()

    const headers = screen.getAllByRole("columnheader")
    expect(headers).toHaveLength(7)
    expect(headers[0]).toHaveTextContent("Subnet ID")
    expect(headers[1]).toHaveTextContent("Availability Zone")
    expect(headers[2]).toHaveTextContent("CIDR")
    expect(headers[3]).toHaveTextContent("IP Version")
    expect(headers[4]).toHaveTextContent("Gateway")
    expect(headers[5]).toHaveTextContent("Network Type")
    expect(headers[6]).toHaveTextContent("")
  })

  it("shows ID, availability zone, CIDR, IP version, gateway and network type; the rest is on the detail page", () => {
    renderComponent()

    expect(screen.getByText("sub-123")).toBeInTheDocument()
    expect(screen.getByText("az1")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.0/24")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.1")).toBeInTheDocument()
    expect(screen.getByText("vxlan")).toBeInTheDocument()
    expect(screen.queryByText("1500")).not.toBeInTheDocument()
    expect(screen.queryByText("1001")).not.toBeInTheDocument()
    expect(screen.queryByText("net-456")).not.toBeInTheDocument()
    expect(screen.queryByText("subnet-789")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("renders - - for missing fields", () => {
    renderComponent([{}])

    const cells = screen.getAllByRole("gridcell").slice(0, 6)
    cells.forEach((cell) => {
      expect(cell).toHaveTextContent("- -")
    })
  })

  it("renders empty state when no subnets", () => {
    renderComponent([])

    expect(screen.getByText("No Subnets")).toBeInTheDocument()
    expect(screen.getByText("This share network has no subnets.")).toBeInTheDocument()
  })

  it("navigates to the subnet detail under this share network when the row is clicked", async () => {
    const user = userEvent.setup()
    renderComponent()

    await user.click(screen.getByText("az1"))

    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })

  it("navigates under the share when the share network was opened from a share", async () => {
    const user = userEvent.setup()
    renderComponent([mockSubnetFull], "share-9")

    await user.click(screen.getByText("az1"))

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/subnets/$subnetId",
      params: { projectId: "proj-1", shareId: "share-9", shareNetworkId: "sn-1", subnetId: "sub-123" },
    })
  })

  it("has a row menu with exactly one item, Show Details, that opens the subnet detail", async () => {
    const user = userEvent.setup()
    renderComponent()

    const buttons = screen.getByTestId("share-network-subnet-row-sub-123").querySelectorAll("button")
    await user.click(buttons[buttons.length - 1])
    expect(mockNavigate).not.toHaveBeenCalled()

    const menuItems = await screen.findAllByRole("menuitem")
    expect(menuItems).toHaveLength(1)
    expect(menuItems[0]).toHaveTextContent("Show Details")

    await user.click(menuItems[0])
    expect(mockNavigate).toHaveBeenCalledTimes(1)
    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })

  it("leaves a subnet without an ID (legacy shape) unclickable and without a menu", async () => {
    const user = userEvent.setup()
    renderComponent([{ availability_zone: "az2" }])

    const row = screen.getByTestId("share-network-subnet-row-no-id")
    expect(within(row).queryByRole("button")).not.toBeInTheDocument()

    await user.click(screen.getByText("az2"))
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
