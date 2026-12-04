import { act, fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { UserRoleDetailsResult } from "@/server/RoleAssignments/types/roleAssignments"
import { IdentityRoleAssignmentDetails } from "./IdentityRoleAssignmentDetails"

const { detailQuery } = vi.hoisted(() => ({ detailQuery: vi.fn() }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { roleAssignments: { getUserDetails: { useSuspenseQuery: detailQuery } } },
}))
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>()
  return {
    ...actual,
    useParams: () => ({ projectId: "p" }),
    useRouteContext: () => ({}),
    useMatches: () => [],
    useNavigate: () => vi.fn(),
    Link: ({
      children,
      to,
      params,
      className,
    }: {
      children: ReactNode
      to: string
      params: { projectId: string; roleId: string }
      className?: string
    }) => (
      <a className={className} href={to.replace("$projectId", params.projectId).replace("$roleId", params.roleId)}>
        {children}
      </a>
    ),
  }
})
const data = (): UserRoleDetailsResult => ({
  user: { id: "alice", name: "Alice" },
  identityState: "available",
  complete: true,
  issues: [],
  roles: [
    {
      id: "reader",
      name: "Reader",
      sources: [
        { kind: "direct", incomplete: false },
        { kind: "group", groupId: "team", incomplete: false },
        { kind: "inherited", originDomainId: "domain", incomplete: false },
        { kind: "implied", priorRoleId: "member", incomplete: true },
      ],
    },
  ],
})
const setup = () =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <IdentityRoleAssignmentDetails
          projectId="p"
          principalId="alice"
          principalType="user"
          routeId="user-detail-route"
        />
      </PortalProvider>
    </I18nProvider>
  )

describe("read-only user role assignment details", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    detailQuery.mockReturnValue([data(), { isError: false }])
  })
  it("shows user data and distinct project-role sources without Back/write buttons", () => {
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "Alice" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "General User Data" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Project Roles" })).toBeInTheDocument()
    expect(screen.getByText("Direct Project Grant")).toBeInTheDocument()
    expect(screen.getByText("Via Group team")).toBeInTheDocument()
    expect(screen.getByText("From Domain domain")).toBeInTheDocument()
    expect(screen.getByText("Implied by Role member")).toBeInTheDocument()
    expect(screen.queryByText("Implied", { exact: true })).not.toBeInTheDocument()
    expect(screen.queryByText("Source Information Incomplete")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /back|edit|delete|grant|revoke/i })).not.toBeInTheDocument()
    expect(detailQuery).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "alice", project_id: "p" }),
      expect.anything()
    )
  })
  it("retains available roles when identity lookup or a role mode is denied", () => {
    detailQuery.mockReturnValue([
      { ...data(), identityState: "forbidden", complete: false, issues: ["direct-forbidden", "collection-incomplete"] },
      { isError: false },
    ])
    setup()
    expect(screen.getByText("User Details Access Denied")).toBeInTheDocument()
    expect(screen.getByText(/Keystone denied the direct-assignment read/)).toBeInTheDocument()
    expect(screen.getByText("Reader")).toBeInTheDocument()
    expect(screen.getByText("1 Loaded")).toBeInTheDocument()
  })
  it("copies the user ID, not the display name", async () => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      setup()
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy alice to clipboard" }))
      })
      expect(writeText).toHaveBeenCalledWith("alice")
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })
  it("copies the assigned role ID from a separate cell, not from the name link", async () => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      setup()
      const link = screen.getByRole("link", { name: "Reader" })
      const copy = screen.getByRole("button", { name: "Copy reader to clipboard" })
      expect(link.closest(".juno-datagrid-cell")).not.toBe(copy.closest(".juno-datagrid-cell"))
      expect(link.querySelector("button")).toBeNull()
      await act(async () => {
        fireEvent.click(copy)
      })
      expect(writeText).toHaveBeenCalledWith("reader")
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })
  it("links both the assigned role and a verified prior role to role details without copy controls", () => {
    const result = data()
    result.roles[0].sources[3].canLinkPriorRole = true
    result.roles[0].sources[3].priorRoleName = "Member"
    detailQuery.mockReturnValue([result, { isError: false }])
    setup()
    const link = screen.getByRole("link", { name: "Member" })
    expect(link.parentElement).toHaveTextContent("Implied by Role Member")
    expect(screen.queryByText("Implied", { exact: true })).not.toBeInTheDocument()
    expect(screen.queryByText("Source Information Incomplete")).not.toBeInTheDocument()
    const url = new URL(link.getAttribute("href")!, "http://localhost")
    expect(url.pathname).toBe("/projects/p/authorization/role-assignments/roles/member")
    expect(screen.getByRole("link", { name: "Reader" })).toHaveAttribute(
      "href",
      "/projects/p/authorization/role-assignments/roles/reader"
    )
    expect(link.querySelector("button")).toBeNull()
  })
  it("does not invent a navigation link for an unresolved prior role", () => {
    setup()
    expect(screen.getByText("Implied by Role member")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "member" })).not.toBeInTheDocument()
  })
  it("links the ID as a fallback when a readable role has no name", () => {
    const result = data()
    result.roles[0].sources[3].canLinkPriorRole = true
    detailQuery.mockReturnValue([result, { isError: false }])
    setup()
    expect(screen.getByRole("link", { name: "member" }).parentElement).toHaveTextContent("Implied by Role member")
  })
  it("retains incomplete-source feedback when the implying role is unknown", () => {
    const result = data()
    delete result.roles[0].sources[3].priorRoleId
    detailQuery.mockReturnValue([result, { isError: false }])
    setup()
    expect(screen.getByText("Implied", { exact: true })).toBeInTheDocument()
    expect(screen.getByText("Source Information Incomplete")).toBeInTheDocument()
  })
})
