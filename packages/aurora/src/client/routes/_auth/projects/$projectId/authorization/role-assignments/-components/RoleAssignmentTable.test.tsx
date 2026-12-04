import { act, fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { RoleAssignmentListResult } from "@/server/RoleAssignments/types/roleAssignments"
import { RoleAssignmentTable } from "./RoleAssignmentTable"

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
    expect(screen.getByText("Team").closest(".juno-datagrid-cell")).toBe(
      screen.getByText("team-id").closest(".juno-datagrid-cell")
    )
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
  it("shows role catalog names as plain text without cross-links and copyable IDs", () => {
    setup({ ...result(), rows: [{ id: "admin-id", name: "admin", roles: [] }] }, "roles")
    expect(screen.getByText("admin")).toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Copy admin-id to clipboard" })).toBeInTheDocument()
  })
  it("paginates only loaded records when no exact total is available", () => {
    const onPageChange = setup({ ...result(), complete: false, totalCount: undefined, pageCount: 3 })
    const buttons = screen
      .getAllByRole("button")
      .filter((button) => !button.getAttribute("aria-label")?.startsWith("Copy "))
    fireEvent.click(buttons.find((button) => !button.hasAttribute("disabled"))!)
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
  it.each(["users", "groups"] as const)(
    "opens %s details by row click and keyboard with separate copy controls and no menus",
    (dataset) => {
      const onShowDetails = vi.fn()
      setup({ ...result(), rows: [{ id: "principal", name: "Principal", roles: [] }] }, dataset, onShowDetails)
      const row = screen.getAllByRole("row")[1]
      fireEvent.click(row)
      expect(onShowDetails).toHaveBeenLastCalledWith(dataset === "users" ? "user" : "group", "principal")
      fireEvent.keyDown(row, { key: "Enter" })
      expect(onShowDetails).toHaveBeenCalledTimes(2)
      expect(screen.getByRole("button", { name: "Copy principal to clipboard" })).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Actions" })).not.toBeInTheDocument()
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    }
  )
  it.each(["users", "groups", "roles"] as const)("copies the %s ID without opening row details", async (dataset) => {
    const previous = Object.getOwnPropertyDescriptor(navigator, "clipboard")
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    try {
      const onShowDetails = vi.fn()
      setup({ ...result(), rows: [{ id: "resource-id", name: "Display name", roles: [] }] }, dataset, onShowDetails)
      const copy = screen.getByRole("button", { name: "Copy resource-id to clipboard" })
      fireEvent.keyDown(copy, { key: "Enter" })
      fireEvent.keyDown(copy, { key: " " })
      await act(async () => {
        fireEvent.click(copy)
      })
      expect(writeText).toHaveBeenCalledWith("resource-id")
      expect(onShowDetails).not.toHaveBeenCalled()
    } finally {
      if (previous) Object.defineProperty(navigator, "clipboard", previous)
      else Reflect.deleteProperty(navigator, "clipboard")
    }
  })
  it.each([undefined, "id-only"])("shows an unnamed group ID only once with one copy control (%s)", (name) => {
    setup({ ...result(), rows: [{ id: "id-only", name, roles: [] }] }, "groups")
    expect(screen.getAllByText("id-only")).toHaveLength(1)
    expect(screen.getAllByRole("button", { name: "Copy id-only to clipboard" })).toHaveLength(1)
  })
})
