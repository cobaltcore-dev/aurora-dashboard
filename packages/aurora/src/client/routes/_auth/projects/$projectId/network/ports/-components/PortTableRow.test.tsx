import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { PortListItem } from "@/server/Network/types/port"
import { PortTableRow } from "./PortTableRow"

const mockNavigate = vi.fn()

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}))

vi.mock("@/client/hooks", () => ({
  useProjectId: () => "proj-1",
}))

const mockPort: PortListItem = {
  id: "port-123",
  name: "db-port",
  description: "Reserved for the DB VM",
  network_id: "net-1",
  network_name: "dualstack-test",
  mac_address: "fa:16:3e:50:a2:79",
  admin_state_up: true,
  status: "DOWN",
  device_id: "server-1",
  device_owner: "compute:region-one-b",
  fixed_ips: [
    { subnet_id: "subnet-v4", ip_address: "10.180.242.42", ip_version: 4, subnet_name: "dualstack-v4" },
    { subnet_id: "subnet-v6", ip_address: "fd00:1234:feed:cafe::328", ip_version: 6, subnet_name: "dualstack-v6" },
  ],
  security_groups: ["sg-default"],
  allowed_address_pairs: [],
  project_id: "proj-1",
}

const unattachedPort: PortListItem = {
  ...mockPort,
  name: "",
  description: "",
  device_id: "",
  device_owner: "",
  fixed_ips: [],
}

const renderComponent = (port: PortListItem = mockPort, showNetwork?: boolean) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <PortTableRow port={port} showNetwork={showNetwork} />
      </PortalProvider>
    </I18nProvider>
  )

describe("PortTableRow", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  describe("Rendering", () => {
    it("renders correct data-testid", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByTestId("port-row-port-123")).toBeInTheDocument()
      })
    })

    it("renders the status and the port name with its ID beneath as a copy affordance", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })
      expect(screen.getByText("DOWN")).toHaveClass("lowercase", "first-letter:uppercase")
      // ID is now shown beneath the name with a copy affordance
      expect(screen.getByText("port-123")).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /copy port-123 to clipboard/i })).toBeInTheDocument()
    })

    it("renders '- -' for the name and keeps the ID beneath when the port has no name", async () => {
      renderComponent({ ...mockPort, name: "" })

      await waitFor(() => {
        // Name line falls back to the placeholder; ID still shown beneath it
        expect(screen.getByText("- -")).toBeInTheDocument()
        expect(screen.getByText("port-123")).toBeInTheDocument()
      })
    })

    it("renders the description", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("Reserved for the DB VM")).toBeInTheDocument()
      })
    })

    it("does not render the project or the MAC address", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })
      expect(screen.queryByText("proj-1")).not.toBeInTheDocument()
      expect(screen.queryByText("fa:16:3e:50:a2:79")).not.toBeInTheDocument()
    })
  })

  describe("Network column", () => {
    it("renders the network name with its ID beneath as a copy affordance", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("dualstack-test")).toBeInTheDocument()
      })
      // network_id is now shown beneath the name with a copy affordance
      expect(screen.getByText("net-1")).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /copy net-1 to clipboard/i })).toBeInTheDocument()
    })

    it("falls back to the network ID when the name is unknown", async () => {
      renderComponent({ ...mockPort, network_name: undefined })

      await waitFor(() => {
        expect(screen.getByText("net-1")).toBeInTheDocument()
      })
    })

    it("is not rendered when the list is scoped to a network", async () => {
      renderComponent(mockPort, false)

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })
      expect(screen.queryByText("dualstack-test")).not.toBeInTheDocument()
      expect(screen.getAllByRole("gridcell")).toHaveLength(6)
    })

    it("is rendered by default", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getAllByRole("gridcell")).toHaveLength(7)
      })
    })
  })

  describe("Fixed IPs column", () => {
    it("renders every fixed IP with its subnet ID beneath as a copy affordance", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("10.180.242.42")).toBeInTheDocument()
      })
      expect(screen.getByText("fd00:1234:feed:cafe::328")).toBeInTheDocument()
      // subnet name is not shown, but the subnet_id is a copy affordance beneath each IP
      expect(screen.queryByText("dualstack-v4")).not.toBeInTheDocument()
      expect(screen.queryByText("dualstack-v6")).not.toBeInTheDocument()
      expect(screen.getByRole("button", { name: /copy subnet-v4 to clipboard/i })).toBeInTheDocument()
      expect(screen.getByRole("button", { name: /copy subnet-v6 to clipboard/i })).toBeInTheDocument()
    })
  })

  describe("Device column", () => {
    it("renders the device owner", async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("compute:region-one-b")).toBeInTheDocument()
      })
      expect(screen.queryByText("server-1")).not.toBeInTheDocument()
    })

    it("renders a dash when the device owner is not set", async () => {
      renderComponent({ ...mockPort, device_owner: "" })

      await waitFor(() => {
        expect(screen.queryByText("server-1")).not.toBeInTheDocument()
      })
      expect(screen.getAllByText("- -")).toHaveLength(1)
    })
  })

  describe("Empty values", () => {
    it("renders '- -' for name, description, fixed IPs and device when not set", async () => {
      renderComponent(unattachedPort)

      await waitFor(() => {
        expect(screen.getAllByText("- -")).toHaveLength(4)
      })
    })
  })

  describe("Navigation", () => {
    const expectedNavigation = {
      to: "/projects/$projectId/network/ports/$portId",
      params: { projectId: "proj-1", portId: "port-123" },
    }

    it("navigates to the details page when the row is clicked", async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })

      await user.click(screen.getByText("db-port"))

      expect(mockNavigate).toHaveBeenCalledWith(expectedNavigation)
    })

    it("navigates to the details page when Show Details is clicked", async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })

      const menuButton = screen.getByRole("button", { name: "Port actions" })
      await user.click(menuButton)
      await user.click(await screen.findByText("Show Details"))

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(expectedNavigation)
      })
    })

    it("does not navigate when the menu button is clicked", async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })

      await user.click(screen.getByRole("button", { name: "Port actions" }))

      expect(mockNavigate).not.toHaveBeenCalled()
    })

    it("renders only read-only menu items", async () => {
      const user = userEvent.setup()
      renderComponent()

      await waitFor(() => {
        expect(screen.getByText("db-port")).toBeInTheDocument()
      })

      await user.click(screen.getByRole("button", { name: "Port actions" }))

      expect(await screen.findByText("Show Details")).toBeInTheDocument()
      expect(screen.getAllByRole("menuitem")).toHaveLength(1)
    })
  })
})
