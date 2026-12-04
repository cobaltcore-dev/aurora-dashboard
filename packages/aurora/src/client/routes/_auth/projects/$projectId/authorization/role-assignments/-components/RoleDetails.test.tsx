import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TRPCClientError } from "@trpc/client"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { RoleDetails } from "./RoleDetails"

const { detailQuery, breadcrumb } = vi.hoisted(() => ({ detailQuery: vi.fn(), breadcrumb: vi.fn() }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { roleAssignments: { getRoleDetails: { useSuspenseQuery: detailQuery } } },
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: breadcrumb }))

const role = { id: "admin-id", name: "admin", description: "Deployment administrator", domain_id: "d" }
const setup = () =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <RoleDetails projectId="p" roleId="admin-id" routeId="role-detail-route" />
      </PortalProvider>
    </I18nProvider>
  )

describe("read-only role details", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    detailQuery.mockReturnValue([role, { isError: false }])
  })
  it("shows the definition and a single page heading without write or Back actions", () => {
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "admin" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "General Role Data" })).toBeInTheDocument()
    expect(screen.getByText("Deployment administrator")).toBeInTheDocument()
    expect(screen.getByText("Domain ID")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /back|edit|delete|grant|revoke/i })).not.toBeInTheDocument()
    expect(breadcrumb).toHaveBeenCalledWith("role-detail-route", "admin")
    expect(detailQuery).toHaveBeenCalledWith(
      { project_id: "p", role_id: "admin-id" },
      expect.objectContaining({ refetchOnWindowFocus: false, refetchOnReconnect: false })
    )
  })
  it("labels global roles without inventing a domain", () => {
    detailQuery.mockReturnValue([{ id: "reader-id", name: "reader" }, { isError: false }])
    setup()
    expect(screen.getByText("Global")).toBeInTheDocument()
    expect(screen.queryByText("Domain ID")).not.toBeInTheDocument()
  })
  it("copies the role ID rather than its name", async () => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      setup()
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy admin-id to clipboard" }))
      })
      expect(writeText).toHaveBeenCalledWith("admin-id")
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })
  it("keeps a header while the definition loads", () => {
    detailQuery.mockImplementation(() => {
      throw new Promise(() => {})
    })
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "Role Details" })).toBeInTheDocument()
    expect(screen.getByText("Loading Role Details")).toBeInTheDocument()
  })
  it.each([
    ["FORBIDDEN", "Access Denied"],
    ["NOT_FOUND", "Role Not Found"],
    ["UNAUTHORIZED", "Session Expired"],
  ])("hides cached definitions after %s and offers retry", (code, title) => {
    const error = Object.assign(TRPCClientError.from(new Error("Private upstream message")), { data: { code } })
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      detailQuery.mockReturnValue([role, { isError: true, error }])
      setup()
      expect(screen.getByText(title)).toBeInTheDocument()
      expect(screen.queryByText("Deployment administrator")).not.toBeInTheDocument()
      expect(screen.queryByText("Private upstream message")).not.toBeInTheDocument()
      detailQuery.mockReturnValue([role, { isError: false }])
      fireEvent.click(screen.getByRole("button", { name: "Try Again" }))
      expect(screen.getByText("Deployment administrator")).toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })
})
