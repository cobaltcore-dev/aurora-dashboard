import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { type ReactNode, useState } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkDetailPanel } from "./ShareNetworkDetailPanel"
import type { ShareNetworkPanelKind } from "./shareNetworkDetailUtils"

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

vi.mock("./SecurityServicePanelContent", () => ({
  SecurityServicePanelContent: ({ securityServiceId }: { securityServiceId: string }) => (
    <div data-testid="security-service-content">security service {securityServiceId}</div>
  ),
}))

vi.mock("./ShareNetworkSubnetPanelContent", () => ({
  ShareNetworkSubnetPanelContent: ({ subnetId }: { subnetId: string }) => (
    <div data-testid="subnet-content">subnet {subnetId}</div>
  ),
}))

vi.mock("./ShareServerPanelContent", () => ({
  ShareServerPanelContent: ({ shareServerId, shareNetworkId }: { shareServerId: string; shareNetworkId: string }) => (
    <div data-testid="share-server-content">
      server {shareServerId} of {shareNetworkId}
    </div>
  ),
}))

const TestWrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

const shareNetwork = { id: "sn-1", share_network_subnets: [{ id: "sub-1" }] } as ShareNetworkDetails

const renderPanel = (openedPanel?: { kind: ShareNetworkPanelKind; id: string }, onClose: () => void = vi.fn()) =>
  render(
    <ShareNetworkDetailPanel
      projectId="proj-1"
      shareNetwork={shareNetwork}
      openedPanel={openedPanel}
      onClose={onClose}
    />,
    { wrapper: TestWrapper }
  )

describe("ShareNetworkDetailPanel", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockPermissions.mockReturnValue({ isPending: false, canReadSecurityServices: true, canListSecurityServices: true })
    mockDetailQuery.mockReturnValue({ data: undefined, status: "pending" })
    mockListQuery.mockReturnValue({ data: undefined, status: "pending" })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders no content while closed", () => {
    renderPanel(undefined)
    expect(screen.queryByTestId("subnet-content")).not.toBeInTheDocument()
    expect(screen.queryByTestId("share-server-content")).not.toBeInTheDocument()
  })

  it("renders the subnet content with the subnet ID as heading", () => {
    renderPanel({ kind: "subnet", id: "sub-1" })
    expect(screen.getByTestId("subnet-content")).toHaveTextContent("subnet sub-1")
    expect(screen.getByRole("dialog")).toHaveTextContent("sub-1")
  })

  it("is 50% of the screen wide", () => {
    renderPanel({ kind: "subnet", id: "sub-1" })
    expect(document.querySelector(".juno-panel")).toHaveClass("!w-1/2")
  })

  it("renders the share server content for the share network", () => {
    renderPanel({ kind: "share-server", id: "srv-1" })
    expect(screen.getByTestId("share-server-content")).toHaveTextContent("server srv-1 of sn-1")
    expect(screen.getByRole("dialog")).toHaveTextContent("srv-1")
  })

  it("renders the security service content for the share network", () => {
    renderPanel({ kind: "security-service", id: "sec-1" })
    expect(screen.getByTestId("security-service-content")).toHaveTextContent("security service sec-1")
  })

  it("uses the security service name as heading when it belongs to the share network", () => {
    mockDetailQuery.mockReturnValue({ data: { id: "sec-1", name: "corp-ldap" }, status: "success" })
    mockListQuery.mockReturnValue({ data: [{ id: "sec-1" }], status: "success" })
    renderPanel({ kind: "security-service", id: "sec-1" })
    expect(screen.getByRole("dialog")).toHaveTextContent("corp-ldap")
  })

  it("uses the ID as heading when the security service is not on the share network", () => {
    mockDetailQuery.mockReturnValue({ data: { id: "sec-1", name: "corp-ldap" }, status: "success" })
    mockListQuery.mockReturnValue({ data: [{ id: "sec-2" }], status: "success" })
    renderPanel({ kind: "security-service", id: "sec-1" })
    expect(screen.getByRole("dialog")).toHaveTextContent("sec-1")
    expect(screen.getByRole("dialog")).not.toHaveTextContent("corp-ldap")
  })

  it("only queries the security service for the security-service kind", () => {
    renderPanel({ kind: "subnet", id: "sub-1" })
    expect(mockDetailQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", securityServiceId: "sub-1" },
      { retry: false, enabled: false }
    )
    expect(mockListQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "sn-1" },
      { retry: false, enabled: false }
    )
  })

  it("calls onClose from the close icon", async () => {
    const onClose = vi.fn()
    renderPanel({ kind: "subnet", id: "sub-1" }, onClose)
    await userEvent.setup().click(screen.getByRole("button", { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })

  it("moves focus into the Panel on open and returns it to the trigger on close", async () => {
    const Host = () => {
      const [opened, setOpened] = useState<{ kind: ShareNetworkPanelKind; id: string } | undefined>()
      return (
        <>
          <button onClick={() => setOpened({ kind: "subnet", id: "sub-1" })}>Show Details</button>
          <ShareNetworkDetailPanel
            projectId="proj-1"
            shareNetwork={shareNetwork}
            openedPanel={opened}
            onClose={() => setOpened(undefined)}
          />
        </>
      )
    }
    const user = userEvent.setup()
    render(<Host />, { wrapper: TestWrapper })

    const trigger = screen.getByRole("button", { name: "Show Details" })
    trigger.focus()
    await user.keyboard("{Enter}")
    expect(screen.getByTestId("subnet-content").parentElement).toHaveFocus()

    await user.click(screen.getByRole("button", { name: /close/i }))
    expect(trigger).toHaveFocus()
  })
})
