import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkSubnetPanelContent } from "./ShareNetworkSubnetPanelContent"

vi.mock("./ShareNetworkSubnetDetailsView", () => ({
  ShareNetworkSubnetDetailsView: ({ subnet }: { subnet: { cidr?: string } }) => (
    <div data-testid="subnet-details-view">{subnet.cidr}</div>
  ),
}))

const shareNetwork = {
  id: "sn-1",
  share_network_subnets: [{ id: "sub-1" }, { id: "sub-2", cidr: "10.0.0.0/24" }],
} as ShareNetworkDetails

const renderComponent = (subnetId: string, network: ShareNetworkDetails = shareNetwork) =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareNetworkSubnetPanelContent projectId="proj-1" shareNetwork={network} subnetId={subnetId} />
    </I18nProvider>
  )

describe("ShareNetworkSubnetPanelContent", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
  })

  it("renders the subnet found inline in the share network", () => {
    renderComponent("sub-2")
    expect(screen.getByTestId("subnet-details-view")).toHaveTextContent("10.0.0.0/24")
  })

  it("shows Subnet Not Found when the share network has no such subnet", () => {
    renderComponent("sub-9")
    expect(screen.getByText("Subnet Not Found")).toBeInTheDocument()
    expect(screen.getByText("This subnet does not exist in this share network.")).toBeInTheDocument()
    expect(screen.queryByTestId("subnet-details-view")).not.toBeInTheDocument()
  })

  it("shows Subnet Not Found when the share network has no subnets", () => {
    renderComponent("sub-1", { id: "sn-1" } as ShareNetworkDetails)
    expect(screen.getByText("Subnet Not Found")).toBeInTheDocument()
  })
})
