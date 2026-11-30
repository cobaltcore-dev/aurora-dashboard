import { cleanup, render, screen, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { SharedFileSystemUnauthorizedRedirect } from "./SharedFileSystemUnauthorizedRedirect"

const { mockTerminate } = vi.hoisted(() => ({ mockTerminate: vi.fn() }))

vi.mock("@/client/trpcClient", () => ({
  trpcClient: { auth: { terminateUserSession: { mutate: mockTerminate } } },
}))

const renderRedirect = () =>
  render(
    <I18nProvider i18n={i18n}>
      <SharedFileSystemUnauthorizedRedirect />
    </I18nProvider>
  )

describe("SharedFileSystemUnauthorizedRedirect", () => {
  const replace = vi.fn()

  beforeEach(() => {
    i18n.activate("en")
    vi.stubGlobal("location", {
      pathname: "/projects/proj-1/shared-file-system/share-networks",
      search: "?sortBy=name",
      hash: "#top",
      replace,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it("shows a redirect status instead of rendering nothing", () => {
    mockTerminate.mockResolvedValue(undefined)
    renderRedirect()

    expect(screen.getByText("Redirecting to Sign-in...")).toBeInTheDocument()
  })

  it("terminates the session, then redirects to Sign-in with the current URL as the return target", async () => {
    mockTerminate.mockResolvedValue(undefined)
    renderRedirect()

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(
        `/?redirect=${encodeURIComponent("/projects/proj-1/shared-file-system/share-networks?sortBy=name#top")}`
      )
    )
    expect(mockTerminate).toHaveBeenCalledOnce()
  })

  it("still redirects when terminating the already expired session fails", async () => {
    mockTerminate.mockRejectedValue(new Error("UNAUTHORIZED"))
    renderRedirect()

    await waitFor(() => expect(replace).toHaveBeenCalledOnce())
  })
})
