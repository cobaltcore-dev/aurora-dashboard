import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { SecurityServicePasswordField } from "./SecurityServicePasswordField"

interface MutationState {
  isPending: boolean
  isSuccess: boolean
  isError: boolean
  data?: { password: string | null }
}

const { mockMutate, mockReset, mockUseMutation } = vi.hoisted(() => ({
  mockMutate: vi.fn(),
  mockReset: vi.fn(),
  mockUseMutation: vi.fn(),
}))

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      revealSecurityServicePassword: {
        useMutation: (options: unknown) => mockUseMutation(options),
      },
    },
  },
}))

const idle: MutationState = { isPending: false, isSuccess: false, isError: false }
let state: MutationState = idle

const setState = (next: MutationState) => {
  state = next
  mockUseMutation.mockImplementation(() => ({ ...state, mutate: mockMutate, reset: mockReset }))
}

const SERVICE_ID = "123e4567-e89b-12d3-a456-426614174003"

const ui = () => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>
      <SecurityServicePasswordField projectId="proj-1" securityServiceId={SERVICE_ID} />
    </PortalProvider>
  </I18nProvider>
)

describe("SecurityServicePasswordField", () => {
  beforeEach(() => {
    i18n.activate("en")
    setState(idle)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("registers the mutation with gcTime 0", () => {
    render(ui())
    expect(mockUseMutation).toHaveBeenCalledWith({ gcTime: 0 })
  })

  it("fetches nothing on mount and shows the placeholder as a password input", () => {
    render(ui())
    expect(mockMutate).not.toHaveBeenCalled()
    const input = screen.getByTestId("security-service-password")
    expect(input).toHaveAttribute("type", "password")
    expect(input).toHaveValue("•".repeat(16))
    expect(screen.getByRole("button", { name: "Reveal" })).toBeInTheDocument()
  })

  it("calls mutate once with the project and service on Reveal", () => {
    render(ui())
    fireEvent.click(screen.getByTestId("toggle-security-service-password"))
    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ project_id: "proj-1", securityServiceId: SERVICE_ID })
  })

  it("shows the value as text once the mutation succeeded", () => {
    setState({ ...idle, isSuccess: true, data: { password: "s3cret" } })
    render(ui())
    const input = screen.getByTestId("security-service-password")
    expect(input).toHaveAttribute("type", "text")
    expect(input).toHaveValue("s3cret")
    expect(screen.getByRole("button", { name: "Hide" })).toBeInTheDocument()
  })

  it("does not call mutate again while pending", () => {
    setState({ ...idle, isPending: true })
    render(ui())
    const button = screen.getByTestId("toggle-security-service-password")
    fireEvent.click(button)
    expect(mockMutate).not.toHaveBeenCalled()
  })

  it("Hide resets the mutation, and the next Reveal fetches again", () => {
    setState({ ...idle, isSuccess: true, data: { password: "s3cret" } })
    const { rerender } = render(ui())
    fireEvent.click(screen.getByRole("button", { name: "Hide" }))
    expect(mockReset).toHaveBeenCalledTimes(1)
    expect(mockMutate).not.toHaveBeenCalled()

    setState(idle)
    rerender(ui())
    expect(screen.getByTestId("security-service-password")).toHaveValue("•".repeat(16))
    expect(document.body.innerHTML).not.toContain("s3cret")

    fireEvent.click(screen.getByRole("button", { name: "Reveal" }))
    expect(mockMutate).toHaveBeenCalledTimes(1)
  })

  it.each([null, ""])("shows an empty input with a Hide button for the password %j", (password) => {
    setState({ ...idle, isSuccess: true, data: { password } })
    render(ui())
    const input = screen.getByTestId("security-service-password")
    expect(input).toHaveAttribute("type", "text")
    expect(input).toHaveValue("")
    fireEvent.click(screen.getByRole("button", { name: "Hide" }))
    expect(mockReset).toHaveBeenCalledTimes(1)
  })

  it("shows the error text on failure, and the next Reveal retries", () => {
    setState({ ...idle, isError: true })
    render(ui())
    expect(screen.getByText("The password could not be loaded. Try again.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Reveal" }))
    expect(mockMutate).toHaveBeenCalledTimes(1)
  })

  it("resets the mutation on unmount", () => {
    const { unmount } = render(ui())
    expect(mockReset).not.toHaveBeenCalled()
    unmount()
    expect(mockReset).toHaveBeenCalledTimes(1)
  })
})
