import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { Keypair } from "@/server/Compute/types/keypair"
import { KeypairTableRow } from "./KeypairTableRow"

const mockNavigate = vi.fn()

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mockNavigate }))
vi.mock("@/client/hooks", () => ({ useProjectId: () => "test-project" }))
vi.mock("@/client/components/ClipboardText", () => ({
  default: ({ text, onClick }: { text: string; onClick?: React.MouseEventHandler }) => (
    <span data-testid="clipboard" onClick={onClick}>
      {text}
    </span>
  ),
}))

function renderRow(keypair: Keypair) {
  render(
    <I18nProvider i18n={i18n}>
      <KeypairTableRow keypair={keypair} />
    </I18nProvider>
  )
}

describe("KeypairTableRow", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => cleanup())

  it("renders name, fingerprint and type", () => {
    renderRow({ name: "my-key", fingerprint: "aa:bb:cc", type: "ssh" })

    expect(screen.getByText("my-key")).toBeInTheDocument()
    expect(screen.getByTestId("clipboard")).toHaveTextContent("aa:bb:cc")
    expect(screen.getByText("ssh")).toBeInTheDocument()
  })

  it("renders '- -' for absent fingerprint and type", () => {
    renderRow({ name: "my-key" })

    expect(screen.getAllByText("- -")).toHaveLength(2)
  })

  it("navigates to the detail page on row click", () => {
    renderRow({ name: "my-key" })

    fireEvent.click(screen.getByTestId("keypair-row-my-key"))

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/compute/ssh-key-pairs/$keypairName",
      params: { projectId: "test-project", keypairName: "my-key" },
    })
  })

  it("does not navigate when the clipboard affordance is clicked", () => {
    renderRow({ name: "my-key", fingerprint: "aa:bb:cc" })

    fireEvent.click(screen.getByTestId("clipboard"))

    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
