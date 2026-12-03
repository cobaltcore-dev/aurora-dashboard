import { render, screen } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { Keypair } from "@/server/Compute/types/keypair"
import { KeypairDetailsView } from "./KeypairDetailsView"

vi.mock("@/client/components/ClipboardText", () => ({
  default: ({ text, iconOnly }: { text: string; iconOnly?: boolean }) =>
    iconOnly ? (
      <button aria-label={`Copy ${text} to clipboard`} data-testid="clipboard-icon" />
    ) : (
      <span data-testid="clipboard">{text}</span>
    ),
}))

function renderView(keypair: Keypair) {
  render(
    <I18nProvider i18n={i18n}>
      <KeypairDetailsView keypair={keypair} />
    </I18nProvider>
  )
}

describe("KeypairDetailsView", () => {
  const fullKeypair: Keypair = {
    name: "my-key",
    type: "ssh",
    fingerprint: "aa:bb:cc:dd",
    public_key: "ssh-rsa AAAAB3NzaC1yc2E user@host",
    created_at: "2024-01-15T10:00:00Z",
    user_id: "user-uuid-123",
  }

  it("renders all fields when the keypair is complete", () => {
    renderView(fullKeypair)

    expect(screen.getByText("my-key")).toBeInTheDocument()
    expect(screen.getByText("ssh")).toBeInTheDocument()
    expect(screen.getByText("aa:bb:cc:dd")).toBeInTheDocument()
    expect(screen.getByText("ssh-rsa AAAAB3NzaC1yc2E user@host")).toBeInTheDocument()
    expect(screen.getByText("user-uuid-123")).toBeInTheDocument()
  })

  it("renders the public key inside a <pre> code block", () => {
    renderView(fullKeypair)

    const pre = screen.getByText(fullKeypair.public_key!).closest("pre")
    expect(pre).toBeInTheDocument()
  })

  it("renders copy affordances for fingerprint and user_id as inline clipboard spans", () => {
    renderView(fullKeypair)

    const clipboards = screen.getAllByTestId("clipboard")
    const texts = clipboards.map((el) => el.textContent)
    expect(texts).toContain("aa:bb:cc:dd")
    expect(texts).toContain("user-uuid-123")
  })

  it("renders a copy icon button for the public key (not inline text)", () => {
    renderView(fullKeypair)

    // public_key copy is iconOnly — no clipboard span for it, only the icon button
    const clipboards = screen.getAllByTestId("clipboard")
    const texts = clipboards.map((el) => el.textContent)
    expect(texts).not.toContain("ssh-rsa AAAAB3NzaC1yc2E user@host")
    expect(screen.getByTestId("clipboard-icon")).toBeInTheDocument()
  })

  it("renders '- -' for absent type, user_id, and created_at (microversion-gated)", () => {
    renderView({ name: "my-key" })

    // type, user_id, created_at are all absent → three '- -' placeholders
    const dashes = screen.getAllByText("- -")
    expect(dashes.length).toBeGreaterThanOrEqual(3)
  })

  it("renders '- -' for absent fingerprint", () => {
    renderView({ name: "my-key" })

    const dashes = screen.getAllByText("- -")
    // fingerprint is also absent, so at least 4 '- -' total
    expect(dashes.length).toBeGreaterThanOrEqual(4)
  })

  it("renders '- -' for absent public key with no copy affordance", () => {
    renderView({ name: "my-key" })

    expect(screen.queryByTestId("clipboard-icon")).not.toBeInTheDocument()
  })

  it("never renders private_key content", () => {
    const keypairWithPrivate: Keypair = {
      ...fullKeypair,
      private_key: "-----BEGIN RSA PRIVATE KEY-----\nSECRET",
    }
    renderView(keypairWithPrivate)

    expect(screen.queryByText(/BEGIN RSA PRIVATE KEY/)).not.toBeInTheDocument()
  })
})
