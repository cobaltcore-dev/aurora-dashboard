import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { ReactNode } from "react"
import type { ShareNetworkSubnetDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkSubnetDetailsView } from "./ShareNetworkSubnetDetailsView"

const { mockLoaderData, mockRouteContext } = vi.hoisted(() => ({
  mockLoaderData: vi.fn(),
  mockRouteContext: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  useLoaderData: () => mockLoaderData(),
  useRouteContext: () => mockRouteContext(),
  Link: ({ to, params, children }: { to: string; params: Record<string, string>; children: ReactNode }) => (
    <a href={Object.entries(params ?? {}).reduce((href, [key, value]) => href.replace(`$${key}`, value), to)}>
      {children}
    </a>
  ),
}))

vi.mock("@/server/Authentication/helpers", () => ({
  getServiceIndex: (services: { type: string }[]) => Object.fromEntries(services.map((s) => [s.type, s])),
}))

const subnet: ShareNetworkSubnetDetails = {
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

const renderComponent = (value: ShareNetworkSubnetDetails = subnet) =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareNetworkSubnetDetailsView subnet={value} projectId="proj-1" />
    </I18nProvider>
  )

describe("ShareNetworkSubnetDetailsView", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockLoaderData.mockReturnValue({ availableServices: [{ type: "network" }] })
    mockRouteContext.mockReturnValue({ enabledServices: undefined, deniedServices: undefined })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("shows one column without a general heading", () => {
    const { container } = renderComponent()

    expect(screen.queryByText("General Subnet Data")).not.toBeInTheDocument()
    expect(container.querySelectorAll("dl")).toHaveLength(1)
    expect(container.querySelector("dl")).toHaveTextContent("sub-123")
  })

  it("shows every subnet field", () => {
    renderComponent()

    for (const label of [
      "ID",
      "Availability Zone",
      "CIDR",
      "IP Version",
      "Gateway",
      "Network Type",
      "MTU",
      "Segmentation ID",
      "Neutron Network",
      "Neutron Subnet",
      "Created",
      "Updated",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    for (const value of ["az1", "10.0.0.0/24", "4", "10.0.0.1", "vxlan", "1500", "1001", "subnet-789"]) {
      expect(screen.getByText(value)).toBeInTheDocument()
    }
  })

  it("links the Neutron network to the Networks scope and never links the Neutron subnet", () => {
    renderComponent()

    expect(screen.getByRole("link", { name: "net-456" })).toHaveAttribute(
      "href",
      "/projects/proj-1/network/networks/net-456"
    )
    expect(screen.queryByRole("link", { name: /subnet-789/ })).not.toBeInTheDocument()
  })

  it("shows the resolved Neutron network and subnet names with the IDs beneath", () => {
    renderComponent({ ...subnet, neutron_net_name: "demo-private", neutron_subnet_name: "demo-private-v4" })

    expect(screen.getByRole("link", { name: "demo-private" })).toHaveAttribute(
      "href",
      "/projects/proj-1/network/networks/net-456"
    )
    expect(screen.getByText("net-456")).toBeInTheDocument()
    expect(screen.getByText("demo-private-v4")).toBeInTheDocument()
    expect(screen.getByText("subnet-789")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /demo-private-v4/ })).not.toBeInTheDocument()
  })

  it("shows the IDs only when the names are not resolved", () => {
    renderComponent({ ...subnet, neutron_net_name: null, neutron_subnet_name: null })

    expect(screen.getByRole("link", { name: "net-456" })).toBeInTheDocument()
    expect(screen.getByText("subnet-789")).toBeInTheDocument()
  })

  it("shows - - for missing fields", () => {
    renderComponent({})

    expect(screen.getAllByText("- -").length).toBeGreaterThanOrEqual(12)
  })

  describe("Neutron network link gate", () => {
    it("shows a plain ID when the network service is not in the catalog", () => {
      mockLoaderData.mockReturnValue({ availableServices: [] })
      renderComponent()

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
      expect(screen.getByText("net-456")).toBeInTheDocument()
    })

    it("shows a plain ID when the networks service is denied", () => {
      mockRouteContext.mockReturnValue({ enabledServices: undefined, deniedServices: ["networks"] })
      renderComponent()

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("shows a plain ID when enabledServices does not include networks", () => {
      mockRouteContext.mockReturnValue({ enabledServices: ["shared-file-system"], deniedServices: undefined })
      renderComponent()

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("links when enabledServices explicitly includes networks", () => {
      mockRouteContext.mockReturnValue({
        enabledServices: ["shared-file-system", "networks"],
        deniedServices: undefined,
      })
      renderComponent()

      expect(screen.getByRole("link", { name: "net-456" })).toBeInTheDocument()
    })
  })
})
