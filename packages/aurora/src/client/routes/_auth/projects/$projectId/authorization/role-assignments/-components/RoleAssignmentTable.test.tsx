import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { RoleAssignmentListResult } from "@/server/RoleAssignments/types/roleAssignments"
import { RoleAssignmentTable } from "./RoleAssignmentTable"

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({
    children,
    params,
    className,
  }: {
    children: ReactNode
    params: { projectId: string; roleId: string }
    className?: string
  }) => (
    <a
      className={className}
      href={`/projects/${params.projectId}/authorization/role-assignments/roles/${params.roleId}`}
    >
      {children}
    </a>
  ),
}))

const result = (): RoleAssignmentListResult => ({
  rows: [
    {
      id: "id-only",
      name: "id-only",
      roles: [
        {
          id: "reader",
          sources: [
            { kind: "implied", priorRoleId: "member", groupId: "team", originDomainId: "domain", incomplete: true },
          ],
        },
      ],
    },
  ],
  roleOptions: [],
  complete: true,
  loadedCount: 1,
  filteredCount: 1,
  totalCount: 1,
  page: 1,
  pageCount: 1,
  issues: [],
})

function setup(
  data = result(),
  dataset: "users" | "groups" | "roles" = "users",
  onShowDetails?: (principalType: "user" | "group", principalId: string) => void
) {
  const onPageChange = vi.fn()
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <RoleAssignmentTable
          projectId="p"
          data={data}
          dataset={dataset}
          hasFilters={false}
          isFetching={false}
          onClearFilters={vi.fn()}
          onPageChange={onPageChange}
          onShowDetails={onShowDetails}
        />
      </PortalProvider>
    </I18nProvider>
  )
  return onPageChange
}

describe("read-only assignment table", () => {
  it("shows separate Name and ID columns", () => {
    setup({ ...result(), rows: [{ id: "alice-id", name: "Alice", roles: [] }] })
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "ID" })).toBeInTheDocument()
    expect(screen.getByRole("columnheader", { name: "Role Count" })).toBeInTheDocument()
  })
  it("keeps group IDs below names in one identity column", () => {
    setup({ ...result(), rows: [{ id: "team-id", name: "Team", roles: [] }] }, "groups")
    expect(screen.getByRole("columnheader", { name: "Name / ID" })).toBeInTheDocument()
    expect(screen.queryByRole("columnheader", { name: /^ID$/ })).not.toBeInTheDocument()
    expect(screen.getByText("Team").parentElement).toBe(screen.getByText("team-id").parentElement)
  })
  it("shows an unnamed/ID-named identity once and only a role count, not provenance", () => {
    setup()
    expect(screen.getAllByText("id-only")).toHaveLength(1)
    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.queryByText("Via Group team")).not.toBeInTheDocument()
    expect(screen.queryByText("Source Information Incomplete")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
  it("omits pagination for one page", () => {
    setup()
    expect(screen.queryByRole("button", { name: /next/i })).not.toBeInTheDocument()
  })
  it("links role catalog names to their detail pages without copy controls", () => {
    setup({ ...result(), rows: [{ id: "admin-id", name: "admin", roles: [] }] }, "roles")
    const link = screen.getByRole("link", { name: "admin" })
    expect(link).toHaveAttribute("href", "/projects/p/authorization/role-assignments/roles/admin-id")
    expect(link).toHaveClass("text-inherit", "no-underline")
    expect(link.querySelector("button")).toBeNull()
  })
  it("paginates only loaded records when no exact total is available", () => {
    const onPageChange = setup({ ...result(), complete: false, totalCount: undefined, pageCount: 3 })
    const buttons = screen.getAllByRole("button")
    fireEvent.click(buttons.find((button) => !button.hasAttribute("disabled"))!)
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
  it.each(["users", "groups"] as const)(
    "opens %s details by row click and keyboard without copy controls or menus",
    (dataset) => {
      const onShowDetails = vi.fn()
      setup({ ...result(), rows: [{ id: "principal", name: "Principal", roles: [] }] }, dataset, onShowDetails)
      const row = screen.getAllByRole("row")[1]
      fireEvent.click(row)
      expect(onShowDetails).toHaveBeenLastCalledWith(dataset === "users" ? "user" : "group", "principal")
      fireEvent.keyDown(row, { key: "Enter" })
      expect(onShowDetails).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole("button", { name: /copy/i })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Actions" })).not.toBeInTheDocument()
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    }
  )
})
