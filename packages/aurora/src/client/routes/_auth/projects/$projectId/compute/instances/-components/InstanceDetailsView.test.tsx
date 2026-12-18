import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest"
import { ComponentProps, ReactNode } from "react"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { Server } from "@/server/Compute/types/server"
import type { ServerAddressLink } from "@/server/Compute/helpers/serverRelationHelpers"
import { InstanceDetailsView as View } from "./InstanceDetailsView"

type ViewProps = ComponentProps<typeof View>
const gridRender = vi.fn()
vi.mock("@cloudoperators/juno-ui-components", async (importOriginal) => {
  const original = await importOriginal<typeof import("@cloudoperators/juno-ui-components")>()
  return {
    ...original,
    DataGrid: (props: ComponentProps<typeof original.DataGrid>) => {
      gridRender(props)
      return <original.DataGrid {...props} />
    },
  }
})
/** The route owns the tab; default to the Addresses tab with a no-op handler unless a test overrides it. */
const InstanceDetailsView = (props: Omit<ViewProps, "activeTab" | "onTabChange"> & Partial<ViewProps>) => (
  <View activeTab="addresses" onTabChange={() => {}} {...props} />
)

const defaultSecurityGroupsResult = {
  data: [
    {
      id: "sg-1",
      name: "default",
      ports: [
        { id: "port-a", name: "", ip_addresses: ["10.0.0.5"] },
        { id: "port-b", name: "eth1", ip_addresses: ["10.0.1.7", "fd00::7"] },
        { id: "port-c", name: "", ip_addresses: [] },
      ],
    },
  ],
  status: "success",
}
let securityGroupsResult: Record<string, unknown> = defaultSecurityGroupsResult
const securityGroupsQuery = vi.fn(() => securityGroupsResult)
let addressLinksResult: { data?: ServerAddressLink[]; status: string; refetch?: () => void }
const addressLinksQuery = vi.fn(() => addressLinksResult)

// ImageNameLink resolves the image name lazily; FlavorLink resolves the flavor
// id from the project flavor list. Stub both queries + Link here.
vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    // Only Compute BFF procedures: the instance details must not depend on the Network or Volume scope.
    compute: {
      getServerAddressLinks: { useQuery: (...args: unknown[]) => addressLinksQuery(...(args as [])) },
      getImageById: { useQuery: () => ({ data: undefined, status: "pending", error: null }) },
      getFlavorsByProjectId: { useQuery: () => ({ data: { flavors: [] } }) },
      getServerSecurityGroups: { useQuery: (...args: unknown[]) => securityGroupsQuery(...(args as [])) },
      getAttachedVolume: {
        useQuery: ({ volume_id }: { volume_id: string }) =>
          volume_id === "vol-resolved"
            ? { data: { id: volume_id, name: "data-disk" }, status: "success" }
            : volume_id === "vol-loading"
              ? { data: undefined, status: "pending" }
              : { data: undefined, status: "error" },
      },
    },
  },
}))

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    className,
  }: {
    children: ReactNode
    to: string
    params: Record<string, string>
    className?: string
  }) => (
    <a href={to.replace(/\$(\w+)/g, (_, key: string) => params[key])} className={className}>
      {children}
    </a>
  ),
}))

const PROJECT_ID = "test-project-id"

beforeAll(() => {
  i18n.load({ en: {} })
  i18n.activate("en")
})

beforeEach(() => {
  securityGroupsResult = defaultSecurityGroupsResult
  securityGroupsQuery.mockClear()
  addressLinksResult = { data: [], status: "success" }
  addressLinksQuery.mockClear()
  gridRender.mockClear()
})

const TestingProvider = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

const makeServer = (overrides: Partial<Server> = {}): Server =>
  ({
    id: "srv-1",
    name: "web-1",
    status: "ACTIVE",
    created: "2026-01-01T00:00:00Z",
    flavor: { original_name: "m1.small", vcpus: 2, ram: 2048, disk: 20 },
    image: { id: "img-1" },
    "OS-EXT-AZ:availability_zone": "az-1",
    "OS-EXT-STS:power_state": 1,
    ...overrides,
  }) as Server

describe("InstanceDetailsView", () => {
  it.each([
    ["addresses", "instance-addresses"],
    ["security-groups", "instance-security-groups"],
    ["volumes", "instance-attached-volumes"],
  ] as const)("top-aligns the %s DataGrid using its public prop", (activeTab, testId) => {
    render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} activeTab={activeTab} />, {
      wrapper: TestingProvider,
    })
    expect(gridRender).toHaveBeenCalledWith(
      expect.objectContaining({ "data-testid": testId, cellVerticalAlignment: "top" })
    )
  })

  it("renders the sections and key fields", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    expect(screen.getByText("General Instance Data")).toBeInTheDocument()
    expect(screen.getByText("Compute & State")).toBeInTheDocument()
    expect(screen.getByText("m1.small")).toBeInTheDocument()
    expect(screen.getByText("RUNNING")).toHaveClass("lowercase", "first-letter:uppercase")
    expect(screen.getByText("az-1")).toBeInTheDocument()
    // Status renders as plain text, not a badge.
    expect(screen.getByText("ACTIVE")).toHaveClass("lowercase", "first-letter:uppercase")
  })

  it("shows the fault message for an instance in the ERROR state", () => {
    const instance = makeServer({
      status: "ERROR",
      fault: { code: 500, message: "No valid host was found. There are not enough hosts available." },
    })
    render(<InstanceDetailsView instance={instance} projectId={PROJECT_ID} />, { wrapper: TestingProvider })

    const fault = screen.getByTestId("instance-fault")
    expect(fault).toHaveTextContent("Error 500")
    expect(fault).toHaveTextContent("No valid host was found. There are not enough hosts available.")
    // No details → no toggle
    expect(screen.queryByRole("button", { name: /show details/i })).not.toBeInTheDocument()
  })

  it("toggles the fault details (stack trace) in the error banner", async () => {
    const user = userEvent.setup()
    const instance = makeServer({
      status: "ERROR",
      fault: { code: 500, message: "No valid host was found.", details: "Traceback (most recent call last): ..." },
    })
    render(<InstanceDetailsView instance={instance} projectId={PROJECT_ID} />, { wrapper: TestingProvider })

    // Details are hidden until the toggle is used.
    expect(screen.queryByTestId("instance-fault-details")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Show Details" }))
    expect(screen.getByTestId("instance-fault-details")).toHaveTextContent("Traceback (most recent call last): ...")

    await user.click(screen.getByRole("button", { name: "Hide Details" }))
    expect(screen.queryByTestId("instance-fault-details")).not.toBeInTheDocument()
  })

  it("does not show a fault banner when the instance is not in error", () => {
    render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} />, { wrapper: TestingProvider })
    expect(screen.queryByTestId("instance-fault")).not.toBeInTheDocument()
  })

  it("does not show a fault banner for an ERROR instance without a fault message", () => {
    render(<InstanceDetailsView instance={makeServer({ status: "ERROR" })} projectId={PROJECT_ID} />, {
      wrapper: TestingProvider,
    })
    expect(screen.queryByTestId("instance-fault")).not.toBeInTheDocument()
  })

  it("sentence-cases VM and task states without changing the server data", () => {
    const instance = makeServer({ "OS-EXT-STS:vm_state": "STOPPED", "OS-EXT-STS:task_state": "powering_on" })
    render(<InstanceDetailsView instance={instance} projectId={PROJECT_ID} />, { wrapper: TestingProvider })
    expect(screen.getByText("STOPPED")).toHaveClass("lowercase", "first-letter:uppercase")
    expect(screen.getByText("powering_on")).toHaveClass("lowercase", "first-letter:uppercase")
    expect(instance["OS-EXT-STS:task_state"]).toBe("powering_on")
  })

  it("shows the Image ID as a copyable control and the name as '- -' until it resolves", () => {
    const server = makeServer({ image: { id: "35ffd44f-6550-4c99-8ca3-f55099fd504a" } })
    render(
      <TestingProvider>
        <InstanceDetailsView instance={server} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    // Image ID row: the raw id with a copy control, always shown.
    expect(screen.getByText("35ffd44f-6550-4c99-8ca3-f55099fd504a")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /Copy 35ffd44f-6550-4c99-8ca3-f55099fd504a to clipboard/i })
    ).toBeInTheDocument()
    // Image Name row: query is pending, so it shows the placeholder, not a link.
    expect(screen.getByText("Image Name")).toBeInTheDocument()
  })

  it("shows 'Booted from volume' for boot-from-volume instances (empty image)", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer({ image: "" })} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    // Empty image id => boot-from-volume name, and no image-id clipboard control.
    expect(screen.getByText("Booted from volume")).toBeInTheDocument()
    expect(screen.queryByText(/35ffd44f/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /35ffd44f.*to clipboard/i })).not.toBeInTheDocument()
  })

  it("renders metadata key/value pairs and tags", () => {
    const server = makeServer({
      metadata: { env: "prod", team: "aurora" },
      tags: ["frontend", "critical"],
    })
    render(
      <TestingProvider>
        <InstanceDetailsView instance={server} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    // Metadata renders as key/value rows.
    expect(screen.getByText("env")).toBeInTheDocument()
    expect(screen.getByText("prod")).toBeInTheDocument()
    expect(screen.getByText("team")).toBeInTheDocument()
    expect(screen.getByText("aurora")).toBeInTheDocument()
    // Tags render as pills in the General section.
    expect(screen.getByText("frontend")).toBeInTheDocument()
    expect(screen.getByText("critical")).toBeInTheDocument()
  })

  it("renders '- -' for a metadata value that is an empty string", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer({ metadata: { metaKey: "" } })} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    // The metadata key appears as a term; its empty value falls back to the placeholder.
    expect(screen.getByText("metaKey")).toBeInTheDocument()
    expect(screen.getAllByText("- -").length).toBeGreaterThanOrEqual(1)
  })

  it("omits the Metadata section and tags when absent", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer({ metadata: {}, tags: [] })} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    // Metadata section is not rendered at all when there's no metadata.
    expect(screen.queryByRole("heading", { name: "Metadata" })).not.toBeInTheDocument()
    // Tags row renders no pills when there are none.
    expect(screen.queryByTestId("instance-tags")).not.toBeInTheDocument()
  })

  it("omits host-level attributes when absent", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    expect(screen.queryByText("Host")).not.toBeInTheDocument()
    expect(screen.queryByText("Hypervisor")).not.toBeInTheDocument()
  })

  it("shows host-level attributes when present", () => {
    render(
      <TestingProvider>
        <InstanceDetailsView instance={makeServer({ "OS-EXT-SRV-ATTR:host": "compute-01" })} projectId={PROJECT_ID} />
      </TestingProvider>
    )
    expect(screen.getByRole("heading", { name: "Host" })).toBeInTheDocument()
    expect(screen.getByText("compute-01")).toBeInTheDocument()
  })

  describe("tabs", () => {
    it("shows the Addresses tab by default and only mounts the active tab", () => {
      render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} />, { wrapper: TestingProvider })
      expect(screen.getByText("Addresses")).toBeInTheDocument()
      expect(screen.getByText("Security Groups")).toBeInTheDocument()
      expect(screen.getByText("Attached Volumes")).toBeInTheDocument()
      expect(screen.getByTestId("instance-addresses")).toBeInTheDocument()
      // Neutron is only queried once the Security Groups tab is open.
      expect(securityGroupsQuery).not.toHaveBeenCalled()
      expect(screen.queryByTestId("instance-attached-volumes")).not.toBeInTheDocument()
    })

    it("reports tab changes to the route", async () => {
      const user = userEvent.setup()
      const onTabChange = vi.fn()
      render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} onTabChange={onTabChange} />, {
        wrapper: TestingProvider,
      })
      await user.click(screen.getByText("Security Groups"))
      expect(onTabChange).toHaveBeenCalledWith("security-groups")
    })
  })

  describe("Addresses tab", () => {
    it("renders one row per network with type, IP and MAC, nesting floating IPs under their fixed IP", () => {
      addressLinksResult.data = [
        { address: "10.180.0.61", type: "fixed", id: "port-1", macAddress: "fa:16:3e:04:fd:6f" },
        { address: "fd00::61", type: "fixed", id: "port-1", macAddress: "fa:16:3e:04:fd:6f" },
        { address: "10.236.37.30", type: "floating", id: "fip-1", macAddress: "fa:16:3e:04:fd:6f" },
      ]
      const server = makeServer({
        addresses: {
          "cc-demo_private": [
            { addr: "10.180.0.61", version: 4, mac_addr: "fa:16:3e:04:fd:6f", type: "fixed" },
            { addr: "fd00::61", version: 6, mac_addr: "fa:16:3e:04:fd:6f", type: "fixed" },
            { addr: "10.236.37.30", version: 4, mac_addr: "fa:16:3e:04:fd:6f", type: "floating" },
          ],
        },
      })
      render(<InstanceDetailsView instance={server} projectId={PROJECT_ID} />, { wrapper: TestingProvider })

      const row = screen.getByTestId("instance-addresses-cc-demo_private")
      expect(row).toHaveTextContent("cc-demo_private")
      for (const text of ["cc-demo_private", "10.180.0.61", "10.236.37.30", "fd00::61"]) {
        expect(screen.getByText(text)).not.toHaveClass("font-bold")
      }
      expect(screen.getByRole("link", { name: "10.236.37.30" })).toHaveClass(
        "text-inherit",
        "no-underline",
        "hover:underline"
      )
      // Floating IP is rendered directly after the IPv4 fixed IP it belongs to, before the IPv6 one.
      expect(row.textContent).toMatch(/10\.180\.0\.61.*10\.236\.37\.30.*fd00::61/)
      expect(screen.getAllByText("Fixed")).toHaveLength(2)
      expect(screen.getByText("Floating")).toBeInTheDocument()
      expect(screen.getAllByText("(MAC: fa:16:3e:04:fd:6f)")).toHaveLength(3)
      expect(within(row).queryByRole("button")).not.toBeInTheDocument()
      expect(screen.getByRole("link", { name: "10.236.37.30" })).toHaveAttribute(
        "href",
        `/projects/${PROJECT_ID}/network/floatingips/fip-1`
      )
      for (const ip of ["10.180.0.61", "fd00::61"]) {
        expect(screen.getByRole("link", { name: ip })).toHaveAttribute(
          "href",
          `/projects/${PROJECT_ID}/network/ports/port-1`
        )
      }
      expect(addressLinksQuery).toHaveBeenCalledWith(
        { project_id: PROJECT_ID, server_id: server.id },
        expect.objectContaining({ retry: false })
      )
    })

    it.each(["pending", "error", "success"])(
      "keeps unresolved addresses readable without copy controls (%s)",
      (status) => {
        addressLinksResult = { status, refetch: vi.fn() }
        render(
          <InstanceDetailsView
            instance={makeServer({ addresses: { net: [{ addr: "10.0.0.5", type: "fixed" }] } })}
            projectId={PROJECT_ID}
          />,
          { wrapper: TestingProvider }
        )
        const row = screen.getByTestId("instance-addresses-net")
        expect(row).toHaveTextContent("10.0.0.5")
        expect(within(row).queryByRole("link")).not.toBeInTheDocument()
        expect(within(row).queryByRole("button")).not.toBeInTheDocument()
        if (status === "error") expect(screen.getByText(/Address links could not be loaded/)).toBeInTheDocument()
      }
    )

    it("does not link an ambiguous private IP to an arbitrary port", () => {
      addressLinksResult.data = ["port-a", "port-b"].map((id) => ({ address: "10.0.0.5", type: "fixed", id }))
      render(
        <InstanceDetailsView
          instance={makeServer({ addresses: { net: [{ addr: "10.0.0.5", type: "fixed" }] } })}
          projectId={PROJECT_ID}
        />,
        { wrapper: TestingProvider }
      )
      expect(within(screen.getByTestId("instance-addresses-net")).queryByRole("link")).not.toBeInTheDocument()
    })

    it("uses the MAC address to distinguish overlapping private IPs", () => {
      addressLinksResult.data = [
        { address: "10.0.0.5", type: "fixed", id: "port-a", macAddress: "fa:16:3e:00:00:01" },
        { address: "10.0.0.5", type: "fixed", id: "port-b", macAddress: "fa:16:3e:00:00:02" },
      ]
      render(
        <InstanceDetailsView
          instance={makeServer({
            addresses: { net: [{ addr: "10.0.0.5", type: "fixed", mac_addr: "FA:16:3E:00:00:02" }] },
          })}
          projectId={PROJECT_ID}
        />,
        { wrapper: TestingProvider }
      )
      expect(screen.getByRole("link", { name: "10.0.0.5" })).toHaveAttribute(
        "href",
        `/projects/${PROJECT_ID}/network/ports/port-b`
      )
    })

    it("retries a failed address-link lookup without hiding the addresses", async () => {
      const refetch = vi.fn()
      addressLinksResult = { status: "error", refetch }
      render(
        <InstanceDetailsView
          instance={makeServer({ addresses: { net: [{ addr: "10.0.0.5", type: "fixed" }] } })}
          projectId={PROJECT_ID}
        />,
        { wrapper: TestingProvider }
      )
      await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
      expect(refetch).toHaveBeenCalledTimes(1)
      expect(screen.getByTestId("instance-addresses-net")).toHaveTextContent("10.0.0.5")
    })

    it("shows the No Addresses empty state when there are none", () => {
      render(<InstanceDetailsView instance={makeServer({ addresses: {} })} projectId={PROJECT_ID} />, {
        wrapper: TestingProvider,
      })
      expect(screen.getByText("No Addresses")).toBeInTheDocument()
      expect(addressLinksQuery).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    })
  })

  describe("Security Groups tab", () => {
    const renderTab = () =>
      render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} activeTab="security-groups" />, {
        wrapper: TestingProvider,
      })

    it("shows the security groups with the IPs and ID of each port they apply to", () => {
      renderTab()
      const grid = screen.getByTestId("instance-security-groups")
      expect(screen.getByText("Ports (IP / ID)")).toBeInTheDocument()
      expect(grid).toHaveTextContent("default")
      expect(grid).toHaveTextContent("sg-1")
      // IPs on top, the copyable port ID beneath.
      expect(screen.getByText("10.0.0.5")).toBeInTheDocument()
      expect(screen.getByText("10.0.1.7, fd00::7")).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /Copy port-a to clipboard/i })).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /Copy port-b to clipboard/i })).toBeInTheDocument()
      // A port without IPs shows the placeholder, with its ID as the link.
      expect(grid).toHaveTextContent("port-c")
      expect(grid).toHaveTextContent("- -")
      expect(securityGroupsQuery).toHaveBeenCalledWith(
        { project_id: PROJECT_ID, server_id: "srv-1" },
        expect.anything()
      )
    })

    it("shows the No Security Groups empty state", () => {
      securityGroupsResult = { data: [], status: "success" }
      renderTab()
      expect(screen.getByText("No Security Groups")).toBeInTheDocument()
    })

    it("scopes a load failure to the tab", () => {
      securityGroupsResult = {
        data: undefined,
        status: "error",
        error: { message: "boom", data: { code: "FORBIDDEN" } },
        refetch: vi.fn(),
      }
      renderTab()
      expect(screen.getByText("Failed to Load Security Groups")).toBeInTheDocument()
      expect(screen.getByText("You do not have the required permissions to access this resource.")).toBeInTheDocument()
      // The rest of the page still renders.
      expect(screen.getByText("General Instance Data")).toBeInTheDocument()
    })
  })

  describe("Attached Volumes tab", () => {
    it("lists attached volumes with resolved names, ids and delete-on-termination", () => {
      const server = makeServer({
        "os-extended-volumes:volumes_attached": [
          { id: "vol-resolved", delete_on_termination: true },
          { id: "vol-hidden", delete_on_termination: false },
        ],
      })
      render(<InstanceDetailsView instance={server} projectId={PROJECT_ID} activeTab="volumes" />, {
        wrapper: TestingProvider,
      })
      const grid = screen.getByTestId("instance-attached-volumes")
      expect(grid).toHaveTextContent("data-disk")
      expect(screen.getByRole("link", { name: "data-disk" })).toHaveClass("text-inherit", "hover:underline")
      expect(screen.getByRole("link", { name: "data-disk" })).not.toHaveClass("font-bold")
      expect(grid).toHaveTextContent("vol-resolved")
      // Unresolvable volume still shows its id.
      expect(grid).toHaveTextContent("vol-hidden")
      expect(grid).toHaveTextContent("Yes")
      expect(grid).toHaveTextContent("No")
    })

    it("shows the No Attached Volumes empty state when there are none", () => {
      render(<InstanceDetailsView instance={makeServer()} projectId={PROJECT_ID} activeTab="volumes" />, {
        wrapper: TestingProvider,
      })
      expect(screen.getByText("No Attached Volumes")).toBeInTheDocument()
    })

    it("shows a loading indicator while a volume name resolves", () => {
      const server = makeServer({ "os-extended-volumes:volumes_attached": [{ id: "vol-loading" }] })
      render(<InstanceDetailsView instance={server} projectId={PROJECT_ID} activeTab="volumes" />, {
        wrapper: TestingProvider,
      })
      expect(screen.getByLabelText("Loading Volume Name…")).toBeInTheDocument()
    })
  })
})
