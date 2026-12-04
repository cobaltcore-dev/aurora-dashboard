import { act, fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TRPCClientError } from "@trpc/client"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { RoleAssignmentListResult } from "@/server/RoleAssignments/types/roleAssignments"
import type { RoleAssignmentSearch } from "../-roleAssignmentSearch"
import { RoleAssignmentListContainer } from "./RoleAssignmentListContainer"

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children, params }: { children: ReactNode; params: { projectId: string; roleId: string } }) => (
    <a href={`/projects/${params.projectId}/authorization/role-assignments/roles/${params.roleId}`}>{children}</a>
  ),
}))

const { listQuery, permissionQuery, refetch } = vi.hoisted(() => ({
  listQuery: vi.fn(),
  permissionQuery: vi.fn(),
  refetch: vi.fn(),
}))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { roleAssignments: { list: { useQuery: listQuery }, canUser: { useQuery: permissionQuery } } },
}))

const result = (): RoleAssignmentListResult => ({
  rows: [
    {
      id: "alice-id",
      name: "Alice",
      roles: [
        {
          id: "reader",
          name: "Reader",
          sources: [
            { kind: "direct", incomplete: false },
            { kind: "group", groupId: "team-id", groupName: "Team", incomplete: false },
          ],
        },
      ],
    },
  ],
  roleOptions: [{ id: "reader", name: "Reader" }],
  complete: true,
  totalCount: 1,
  loadedCount: 1,
  filteredCount: 1,
  page: 1,
  pageCount: 1,
  issues: [],
})

const search = (overrides: Partial<RoleAssignmentSearch> = {}): RoleAssignmentSearch => ({
  tab: "users",
  search: "",
  roleIds: [],
  page: 1,
  ...overrides,
})

const queryResult = (overrides: Record<string, unknown> = {}) => ({
  data: result(),
  refetch,
  isFetching: false,
  isError: false,
  isPlaceholderData: false,
  dataUpdatedAt: 0,
  ...overrides,
})

function setup(state = search()) {
  const onSearchChange = vi.fn()
  const view = (params: RoleAssignmentSearch) => (
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <RoleAssignmentListContainer projectId="p" search={params} onSearchChange={onSearchChange} />
      </PortalProvider>
    </I18nProvider>
  )
  const rendered = render(view(state))
  return { onSearchChange, ...rendered, update: (next: RoleAssignmentSearch) => rendered.rerender(view(next)) }
}

describe("role assignment lists", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    permissionQuery.mockReturnValue({ data: [true, true], isLoading: false, isError: false })
    listQuery.mockReturnValue(queryResult())
  })
  it("renders three dataset tabs, names, IDs and role counts without write or copy controls", () => {
    setup()
    for (const tab of ["Users", "Groups", "Roles"]) expect(screen.getByText(tab)).toBeInTheDocument()
    expect(screen.getByText("Alice")).toBeInTheDocument()
    expect(screen.getByText("alice-id")).toBeInTheDocument()
    expect(screen.getByText("Role Count")).toBeInTheDocument()
    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.queryByText("Direct")).not.toBeInTheDocument()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /create|delete|grant|revoke|copy/i })).not.toBeInTheDocument()
  })
  it("keeps tabs and the search toolbar visible while the initial dataset loads", () => {
    listQuery.mockReturnValue(queryResult({ data: undefined, isFetching: true }))
    setup()
    expect(screen.getByText("Groups")).toBeInTheDocument()
    expect(screen.getByText("Loading Role Assignments")).toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeInTheDocument()
    expect(screen.queryByText(/Last Updated|Items/)).not.toBeInTheDocument()
  })
  it("keeps role controls wide enough and the role count header on one line", () => {
    setup()
    expect(screen.getByRole("button", { name: /Filter By/ })).toHaveClass("min-w-44")
    expect(screen.getByRole("combobox").closest(".juno-combobox-wrapper")).toHaveClass("min-w-48")
    expect(screen.getByRole("columnheader", { name: "Role Count" })).toHaveClass("jn:whitespace-nowrap")
  })
  it("preserves the raw input while normalizing the requested search term", () => {
    setup(search({ search: " Alice " }))
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue(" Alice ")
    expect(listQuery).toHaveBeenCalledWith(expect.objectContaining({ search: "Alice" }), expect.anything())
  })
  it("requests actual data even when the advisory check cannot confirm access", () => {
    permissionQuery.mockReturnValue({ data: [false, false], isLoading: false, isError: false })
    setup()
    expect(screen.queryByText(/local permission check could not confirm access/)).not.toBeInTheDocument()
    expect(listQuery).toHaveBeenCalled()
    expect(screen.getByText("Alice")).toBeInTheDocument()
  })
  it("switches datasets and resets list-specific search and pagination", () => {
    const { onSearchChange } = setup(search({ search: "Alice", roleIds: ["reader"], page: 1 }))
    fireEvent.click(screen.getByText("Groups"))
    expect(onSearchChange).toHaveBeenCalledWith(search({ tab: "groups" }))
  })
  it("debounces search into URL state and follows external navigation", async () => {
    vi.useFakeTimers()
    try {
      const { onSearchChange, update } = setup()
      fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), { target: { value: "Bob" } })
      expect(onSearchChange).not.toHaveBeenCalled()
      await act(async () => {
        vi.advanceTimersByTime(500)
      })
      expect(onSearchChange).toHaveBeenCalledWith(search({ search: "Bob" }))
      update(search({ search: "Alice" }))
      expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue("Alice")
    } finally {
      vi.useRealTimers()
    }
  })
  it("shows distinct filtered-empty and incomplete states", () => {
    listQuery.mockReturnValue(queryResult({ data: { ...result(), rows: [], filteredCount: 0, totalCount: 0 } }))
    const view = setup(search({ search: "nobody" }))
    expect(screen.getByText("No Matching Records")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Clear All" }))
    expect(view.onSearchChange).toHaveBeenCalledWith(search())
    view.unmount()
    listQuery.mockReturnValue(
      queryResult({
        data: {
          ...result(),
          rows: [],
          complete: false,
          totalCount: undefined,
          filteredCount: 0,
          issues: ["collection-incomplete"],
        },
      })
    )
    setup()
    expect(screen.getByText("No Records Loaded")).toBeInTheDocument()
    expect(screen.getByText(/Total Unknown/)).toBeInTheDocument()
    expect(screen.queryByText("No Records Found")).not.toBeInTheDocument()
  })
  it("has no refresh button and does not configure polling or focus refetch", () => {
    setup()
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument()
    expect(refetch).not.toHaveBeenCalled()
    expect(listQuery.mock.calls[0][1]).toMatchObject({ refetchOnWindowFocus: false, refetchOnReconnect: false })
    expect(listQuery.mock.calls[0][1].refetchInterval).toBeUndefined()
  })
  it("hides exact counts and labels stale data after a refresh failure", () => {
    listQuery.mockReturnValue(queryResult({ isError: true, error: new Error("Network failure") }))
    setup()
    expect(screen.getByText(/Refreshing failed/)).toBeInTheDocument()
    expect(screen.queryByText("1 Items")).not.toBeInTheDocument()
    expect(screen.getByText("Alice")).toBeInTheDocument()
  })
  it("keeps the last successful fetch time visible during background refresh", () => {
    listQuery.mockReturnValue(queryResult({ isFetching: true, dataUpdatedAt: Date.now() - 60_000 }))
    setup()
    expect(screen.getByText(/Last Updated/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument()
  })
  it("retains the last successful fetch time but hides stale counts for a pending search", () => {
    listQuery.mockReturnValue(queryResult({ dataUpdatedAt: Date.now() - 60_000 }))
    const view = setup()
    listQuery.mockReturnValue(queryResult({ isFetching: true, isPlaceholderData: true }))
    view.update(search({ search: "Bob" }))
    expect(screen.getByText(/Last Updated/)).toBeInTheDocument()
    expect(screen.queryByText("1 Items")).not.toBeInTheDocument()
  })
  it("provides German labels for the new feature", () => {
    i18n.activate("de")
    setup()
    expect(screen.getByText("Benutzer")).toBeInTheDocument()
    expect(screen.getByText("Gruppen")).toBeInTheDocument()
    expect(screen.getByText("Rollen")).toBeInTheDocument()
    i18n.activate("en")
  })
  it("does not add assignment filters to the role catalog", () => {
    setup(search({ tab: "roles" }))
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeInTheDocument()
    expect(screen.queryByText("Filter By")).not.toBeInTheDocument()
    expect(screen.queryByText("Role Count")).not.toBeInTheDocument()
  })
  it.each(["users", "groups", "roles"] as const)(
    "uses Juno's default Search placeholder without an extra label in %s",
    (tab) => {
      setup(search({ tab }))
      expect(screen.getByPlaceholderText("Search…")).toBeInTheDocument()
      expect(screen.queryByText("Search by Name or ID")).not.toBeInTheDocument()
      expect(screen.queryByText("Search", { selector: "label" })).not.toBeInTheDocument()
    }
  )
  it("sends role catalog free-text search to the BFF without assignment filters", () => {
    setup(search({ tab: "roles", search: "reader", roleIds: ["ignored"], page: 1 }))
    expect(listQuery).toHaveBeenCalledWith(
      expect.objectContaining({ dataset: "roles", search: "reader", roleIds: [] }),
      expect.anything()
    )
    expect(screen.queryByText("ignored")).not.toBeInTheDocument()
  })
  it("hides cached records after read access is denied and supports retry", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const error = Object.assign(TRPCClientError.from(new Error("private upstream message")), {
        data: { code: "FORBIDDEN" },
      })
      listQuery.mockReturnValue(queryResult({ isError: true, error }))
      const view = setup()
      expect(screen.getByText("Access Denied")).toBeInTheDocument()
      expect(screen.queryByText("Alice")).not.toBeInTheDocument()
      expect(screen.queryByText("private upstream message")).not.toBeInTheDocument()
      expect(screen.getByText("Groups")).toBeInTheDocument()
      listQuery.mockReturnValue(queryResult())
      fireEvent.click(screen.getByRole("button", { name: "Try Again" }))
      expect(refetch).toHaveBeenCalledTimes(1)
      view.update(search())
      expect(screen.getByText("Alice")).toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })
  it("shows a safe upstream HTTP status when the Identity read fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      const error = Object.assign(TRPCClientError.from(new Error("Identity read request failed (HTTP 503).")), {
        data: { code: "INTERNAL_SERVER_ERROR" },
      })
      listQuery.mockReturnValue(queryResult({ data: undefined, isError: true, error }))
      setup()
      expect(await screen.findByText("503")).toBeInTheDocument()
      expect(screen.getByText("Failed to Load Role Assignments")).toBeInTheDocument()
      expect(screen.getByText("Groups")).toBeInTheDocument()
      expect(screen.getByRole("searchbox", { name: "Search" })).toBeInTheDocument()
    } finally {
      consoleError.mockRestore()
    }
  })
  it.each([{ search: "Alice" }, { roleIds: ["reader"] }, { page: 2 }])(
    "retains input focus and controls across pending query changes: %j",
    (next) => {
      const view = setup()
      const input = screen.getByRole("searchbox", { name: "Search" })
      input.focus()
      listQuery.mockReturnValue(queryResult({ isFetching: true, isPlaceholderData: true }))
      view.update(search(next))
      expect(screen.getByRole("searchbox", { name: "Search" })).toBe(input)
      expect(input).toHaveFocus()
      expect(screen.getByText("Loading Role Assignments")).toBeInTheDocument()
      expect(screen.queryByText("Alice")).not.toBeInTheDocument()
    }
  )
  it("does not clamp a pending page against the previous page result", () => {
    listQuery.mockReturnValue(
      queryResult({ data: { ...result(), pageCount: 3 }, isPlaceholderData: true, isFetching: true })
    )
    const view = setup(search({ page: 2 }))
    expect(view.onSearchChange).not.toHaveBeenCalled()
  })
  it("preserves trailing spaces and newer drafts when its own URL update is acknowledged", async () => {
    vi.useFakeTimers()
    try {
      const view = setup()
      const input = screen.getByRole("searchbox", { name: "Search" })
      fireEvent.change(input, { target: { value: "Alice " } })
      await act(async () => {
        vi.advanceTimersByTime(500)
      })
      expect(view.onSearchChange).toHaveBeenCalledWith(search({ search: "Alice " }))
      fireEvent.change(input, { target: { value: "Alice Smith " } })
      view.update(search({ search: "Alice " }))
      expect(input).toHaveValue("Alice Smith ")
      await act(async () => {
        vi.advanceTimersByTime(500)
      })
      expect(view.onSearchChange).toHaveBeenLastCalledWith(search({ search: "Alice Smith " }))
    } finally {
      vi.useRealTimers()
    }
  })
  it("retains a role filter selected while a search debounce is pending", async () => {
    vi.useFakeTimers()
    try {
      const view = setup()
      fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), { target: { value: "Alice " } })
      view.update(search({ roleIds: ["reader"] }))
      await act(async () => {
        vi.advanceTimersByTime(500)
      })
      expect(view.onSearchChange).toHaveBeenLastCalledWith(search({ search: "Alice ", roleIds: ["reader"] }))
    } finally {
      vi.useRealTimers()
    }
  })
})
