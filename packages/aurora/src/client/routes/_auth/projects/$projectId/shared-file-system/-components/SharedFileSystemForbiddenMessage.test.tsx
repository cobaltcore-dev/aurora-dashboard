import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { SharedFileSystemForbiddenMessage } from "./SharedFileSystemForbiddenMessage"

vi.mock("@tanstack/react-router", () => ({
  useParams: () => ({ projectId: "project-1" }),
}))
vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

beforeAll(() => {
  i18n.load("en", {})
  i18n.activate("en")
})

const renderMessage = (props: { body: string; withHeader?: boolean }) =>
  render(
    <I18nProvider i18n={i18n}>
      <SharedFileSystemForbiddenMessage {...props} />
    </I18nProvider>
  )

describe("SharedFileSystemForbiddenMessage", () => {
  it("renders the info message with the given body and no title by default", () => {
    renderMessage({ body: "You don't have permission." })
    expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
    expect(screen.getByText("You don't have permission.")).toBeInTheDocument()
    expect(screen.queryByText("Shared File System")).not.toBeInTheDocument()
  })

  it("renders the scope title above the message with withHeader", () => {
    renderMessage({ body: "You don't have permission.", withHeader: true })
    expect(screen.getByRole("heading", { name: "Shared File System" })).toBeInTheDocument()
    expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
    expect(screen.getByText("You don't have permission.")).toBeInTheDocument()
  })
})
