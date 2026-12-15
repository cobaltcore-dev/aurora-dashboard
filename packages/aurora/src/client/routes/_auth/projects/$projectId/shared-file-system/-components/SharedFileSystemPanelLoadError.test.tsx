import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { type ReactNode } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { SharedFileSystemPanelLoadError } from "./SharedFileSystemPanelLoadError"

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect",
  () => ({ SharedFileSystemUnauthorizedRedirect: () => <div>Redirecting to Sign-in…</div> })
)

vi.mock("@/client/hooks/useProjectId", () => ({
  useProjectId: () => "proj-1",
}))

const TestWrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

const renderError = (code: string, onRetry = vi.fn()) =>
  render(
    <SharedFileSystemPanelLoadError
      error={{ data: { code } }}
      onRetry={onRetry}
      notFoundTitle="Resource Not Found"
      notFoundDescription="This resource does not exist."
      forbiddenDescription="You do not have the required permissions."
      errorTitle="Error Loading Resource"
      errorDescription="The resource could not be loaded."
    />,
    { wrapper: TestWrapper }
  )

describe("SharedFileSystemPanelLoadError", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
  })

  it("renders NOT_FOUND with code 404 and no buttons", () => {
    renderError("NOT_FOUND")
    expect(screen.getByText("404")).toBeInTheDocument()
    expect(screen.getByText("Resource Not Found")).toBeInTheDocument()
    expect(screen.getByText("This resource does not exist.")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("renders BAD_REQUEST as not found", () => {
    renderError("BAD_REQUEST")
    expect(screen.getByText("Resource Not Found")).toBeInTheDocument()
  })

  it("renders FORBIDDEN as the Insufficient Permissions message", () => {
    renderError("FORBIDDEN")
    expect(screen.getByRole("alert")).toHaveTextContent("Insufficient Permissions")
    expect(document.querySelector(".juno-message")).not.toBeInTheDocument()
    expect(document.querySelector(".juno-status-code")).not.toBeInTheDocument()
    expect(screen.getByText("You do not have the required permissions.")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("redirects to Sign-in on UNAUTHORIZED", () => {
    renderError("UNAUTHORIZED")
    expect(screen.getByText("Redirecting to Sign-in…")).toBeInTheDocument()
  })

  it("renders a generic error with Try Again that calls onRetry", async () => {
    const onRetry = vi.fn()
    renderError("INTERNAL_SERVER_ERROR", onRetry)
    expect(screen.getByText("Error Loading Resource")).toBeInTheDocument()
    expect(screen.getByText("The resource could not be loaded.")).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole("button", { name: "Try Again" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})
