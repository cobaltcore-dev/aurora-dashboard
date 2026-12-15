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
  })

  afterEach(() => {
    cleanup()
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

  it("renders the share server content for the share network", () => {
    renderPanel({ kind: "share-server", id: "srv-1" })
    expect(screen.getByTestId("share-server-content")).toHaveTextContent("server srv-1 of sn-1")
    expect(screen.getByRole("dialog")).toHaveTextContent("srv-1")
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
