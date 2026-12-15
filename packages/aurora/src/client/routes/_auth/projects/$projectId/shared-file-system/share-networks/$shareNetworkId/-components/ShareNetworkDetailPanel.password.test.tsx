import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useState, type ReactNode } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { ShareNetworkDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkDetailPanel } from "./ShareNetworkDetailPanel"
import type { ShareNetworkPanelKind } from "./shareNetworkDetailUtils"

const { mockMutate, mockReset } = vi.hoisted(() => ({ mockMutate: vi.fn(), mockReset: vi.fn() }))

vi.mock("@/client/trpcClient", () => {
  const services = [
    { id: "sec-1", name: "corp-ldap" },
    { id: "sec-2", name: "corp-kerberos" },
  ]
  return {
    trpcReact: {
      sharedFileSystem: {
        getSecurityServiceById: {
          useQuery: ({ securityServiceId }: { securityServiceId: string }) => ({
            status: "success",
            data: services.find((service) => service.id === securityServiceId),
            refetch: vi.fn(),
          }),
        },
        listSecurityServices: { useQuery: () => ({ status: "success", data: services, refetch: vi.fn() }) },
        // Per-instance state like a real mutation: it lives and dies with the field
        revealSecurityServicePassword: {
          useMutation: () => {
            const [password, setPassword] = useState<string | undefined>()
            return {
              mutate: (input: unknown) => {
                mockMutate(input)
                setPassword("secret-1")
              },
              reset: () => {
                mockReset()
                setPassword(undefined)
              },
              isSuccess: password !== undefined,
              isPending: false,
              isError: false,
              data: password === undefined ? undefined : { password },
            }
          },
        },
      },
    },
  }
})

vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => ({
    isPending: false,
    canReadSecurityServices: true,
    canListSecurityServices: true,
  }),
}))

const TestWrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

const shareNetwork = { id: "sn-1" } as ShareNetworkDetails

type Opened = { kind: ShareNetworkPanelKind; id: string } | undefined

const panel = (openedPanel: Opened) => (
  <ShareNetworkDetailPanel projectId="proj-1" shareNetwork={shareNetwork} openedPanel={openedPanel} onClose={vi.fn()} />
)

describe("ShareNetworkDetailPanel password lifecycle", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("discards the revealed password when the Panel closes", async () => {
    const { rerender } = render(panel({ kind: "security-service", id: "sec-1" }), { wrapper: TestWrapper })

    await userEvent.setup().click(screen.getByRole("button", { name: "Reveal" }))
    expect(mockMutate).toHaveBeenCalledWith({ project_id: "proj-1", securityServiceId: "sec-1" })
    expect(screen.getByDisplayValue("secret-1")).toBeInTheDocument()

    mockReset.mockClear()
    rerender(panel(undefined))

    expect(mockReset).toHaveBeenCalled()
    expect(screen.queryByDisplayValue("secret-1")).not.toBeInTheDocument()
  })

  it("does not carry the password over when switching to another security service", async () => {
    const { rerender } = render(panel({ kind: "security-service", id: "sec-1" }), { wrapper: TestWrapper })

    await userEvent.setup().click(screen.getByRole("button", { name: "Reveal" }))
    expect(screen.getByDisplayValue("secret-1")).toBeInTheDocument()

    mockReset.mockClear()
    rerender(panel({ kind: "security-service", id: "sec-2" }))

    expect(mockReset).toHaveBeenCalled()
    expect(screen.queryByDisplayValue("secret-1")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Reveal" })).toBeInTheDocument()
  })
})
