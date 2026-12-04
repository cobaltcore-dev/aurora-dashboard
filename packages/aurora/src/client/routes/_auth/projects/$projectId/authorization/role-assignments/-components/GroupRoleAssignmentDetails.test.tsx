import { act, fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { useNavigate } from "@tanstack/react-router"
import { TRPCClientError } from "@trpc/client"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { GroupRoleDetailsResult } from "@/server/RoleAssignments/types/roleAssignments"
import { IdentityRoleAssignmentDetails } from "./IdentityRoleAssignmentDetails"

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: vi.fn(() => vi.fn()),
  useParams: vi.fn(() => ({ projectId: "p" })),
  useRouteContext: vi.fn(() => ({})),
  useMatches: vi.fn(() => []),
  Link: ({ children, params }: { children: ReactNode; params: { projectId: string; roleId: string } }) => (
    <a href={`/projects/${params.projectId}/authorization/role-assignments/roles/${params.roleId}`}>{children}</a>
  ),
}))

const { detailQuery, breadcrumb } = vi.hoisted(() => ({ detailQuery: vi.fn(), breadcrumb: vi.fn() }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { roleAssignments: { getGroupDetails: { useSuspenseQuery: detailQuery } } },
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: breadcrumb }))

const data = (): GroupRoleDetailsResult => ({
  group: { id: "team", name: "Team" },
  identityState: "available",
  complete: true,
  roles: [{ id: "reader", name: "Reader", sources: [{ kind: "direct", incomplete: false }] }],
})
const navigate = vi.fn()
const setup = () =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <IdentityRoleAssignmentDetails
          projectId="p"
          principalId="team"
          principalType="group"
          routeId="group-detail-route"
        />
      </PortalProvider>
    </I18nProvider>
  )

describe("read-only group role assignment details", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useNavigate).mockReturnValue(navigate)
    detailQuery.mockReturnValue([data(), { isError: false }])
  })
  it("shows one page heading, group data and direct project-role sources without write actions", () => {
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "Team" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "General Group Data" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Direct Project Roles" })).toBeInTheDocument()
    expect(screen.getByText("Direct Project Grant")).toBeInTheDocument()
    expect(screen.getByText("reader")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Reader" })).toHaveAttribute(
      "href",
      "/projects/p/authorization/role-assignments/roles/reader"
    )
    expect(screen.queryByRole("button", { name: /edit|delete|grant|revoke|add member/i })).not.toBeInTheDocument()
    expect(breadcrumb).toHaveBeenCalledWith("group-detail-route", "Team")
  })
  it("copies the group ID rather than its name without navigation", async () => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      setup()
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy team to clipboard" }))
      })
      expect(writeText).toHaveBeenCalledWith("team")
      expect(navigate).not.toHaveBeenCalled()
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })
  it("does not render a Back button", () => {
    setup()
    expect(screen.queryByRole("button", { name: /back/i })).not.toBeInTheDocument()
  })
  it("keeps roles visible when the independent group identity lookup is denied", () => {
    detailQuery.mockReturnValue([{ ...data(), identityState: "forbidden" }, { isError: false }])
    setup()
    expect(screen.getByText("Group Details Access Denied")).toBeInTheDocument()
    expect(screen.getByText("Direct Project Grant")).toBeInTheDocument()
  })
  it("labels actually incomplete collections and sources only in the affected detail section", () => {
    detailQuery.mockReturnValue([
      { ...data(), complete: false, roles: [{ id: "reader", sources: [{ kind: "unknown", incomplete: true }] }] },
      { isError: false },
    ])
    setup()
    expect(screen.getByText(/direct-role collection is incomplete/)).toBeInTheDocument()
    expect(screen.getByText("Source Information Incomplete")).toBeInTheDocument()
    expect(screen.getByText("1 Loaded")).toBeInTheDocument()
  })
  it("preserves a header and back navigation while loading", () => {
    detailQuery.mockImplementation(() => {
      throw new Promise(() => {})
    })
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "Group Details" })).toBeInTheDocument()
    expect(screen.getByText("Loading Group Details")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /back/i })).not.toBeInTheDocument()
  })
  it("does not keep displaying cached group data after the project relationship is lost", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const error = Object.assign(TRPCClientError.from(new Error("Private upstream error")), {
        data: { code: "NOT_FOUND", httpStatus: 404 },
      })
      detailQuery.mockReturnValue([data(), { isError: true, error }])
      setup()
      expect(screen.getByText("Group Not Found")).toBeInTheDocument()
      expect(screen.queryByText("Direct Project Grant")).not.toBeInTheDocument()
      expect(screen.queryByText("Private upstream error")).not.toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })
})
