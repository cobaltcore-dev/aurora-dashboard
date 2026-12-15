import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { SharedFileSystemForbiddenStatus } from "./SharedFileSystemForbiddenStatus"

vi.mock("@/client/hooks/useProjectId", () => ({
  useProjectId: () => "project-1",
}))
vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

beforeAll(() => {
  i18n.load("en", {})
  i18n.activate("en")
})

const renderStatus = (props: { body: string; withHeader?: boolean; pageLevel?: boolean }) =>
  render(
    <I18nProvider i18n={i18n}>
      <SharedFileSystemForbiddenStatus {...props} />
    </I18nProvider>
  )

describe("SharedFileSystemForbiddenStatus", () => {
  it("renders an error Status with the given body, no code and no title by default", () => {
    const { container } = renderStatus({ body: "You do not have the required permissions." })
    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")
    expect(screen.getByText("You do not have the required permissions.")).toBeInTheDocument()
    expect(container.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(container.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(screen.queryByText("Shared File System")).not.toBeInTheDocument()
  })

  it("renders the scope title above the alert and the 403 code with withHeader", () => {
    const { container } = renderStatus({ body: "You do not have the required permissions.", withHeader: true })
    expect(screen.getByRole("heading", { name: "Shared File System" })).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")
    expect(container.querySelector(".juno-status-code")).toHaveTextContent("403")
  })

  it("shows the 403 code with pageLevel and no header", () => {
    const { container } = renderStatus({ body: "You do not have the required permissions.", pageLevel: true })
    expect(screen.queryByRole("heading", { name: "Shared File System" })).not.toBeInTheDocument()
    expect(container.querySelector(".juno-status-code")).toHaveTextContent("403")
  })
})
