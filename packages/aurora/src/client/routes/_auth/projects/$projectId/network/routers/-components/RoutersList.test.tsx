import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { TRPCClientError } from "@trpc/client"
import type { TrpcClient } from "@/client/trpcClient"
import type { RouterListItem } from "@/server/Network/types/router"
import type { Filter, SelectedFilter } from "@/client/components/ListToolbar/types"
import { Routers } from "./RoutersList"

// Mocked URL search params as a small external store, so navigate() re-renders like the real router
const { searchStore, mockRouter } = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  return {
    searchStore: {
      params: {} as Record<string, unknown>,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      set(params: Record<string, unknown>) {
        this.params = params
        listeners.forEach((listener) => listener())
      },
    },
    mockRouter: {
      state: { location: { pathname: "/projects/proj-1/network/routers", searchStr: "", hash: "" } },
    },
  }
})

const setUrlSearch = (params: Record<string, unknown>) => searchStore.set(params)

const mockNavigate = vi.fn(
  (opts: { search: (prev: Record<string, unknown>) => Record<string, unknown>; replace?: boolean }) => {
    if (typeof opts.search === "function") {
      setUrlSearch(opts.search(searchStore.params))
    }
  }
)

vi.mock("@tanstack/react-router", async () => {
  const { useSyncExternalStore } = await import("react")
  return {
    useSearch: () => useSyncExternalStore(searchStore.subscribe, () => searchStore.params),
    useNavigate: () => mockNavigate,
    useRouter: () => mockRouter,
  }
})

vi.mock("./RouterListContainer", () => ({
  RouterListContainer: ({
    routers,
    isFiltered,
    currentPage,
    totalPages,
    onPageChange,
  }: {
    routers?: RouterListItem[]
    isFiltered?: boolean
    currentPage?: number
    totalPages?: number
    onPageChange?: (page: number) => void
  }) => (
    <div
      data-testid="router-list-container"
      data-is-filtered={String(Boolean(isFiltered))}
      data-current-page={currentPage}
      data-total-pages={totalPages}
    >
      {routers?.map((router) => (
        <div key={router.id} data-testid={`router-${router.id}`}>
          {router.name}
        </div>
      ))}
      <button onClick={() => onPageChange?.(2)}>Go to page 2</button>
    </div>
  ),
}))

// The toolbar components have their own tests; here they only expose their callbacks
vi.mock("@/client/components/ListToolbar/FiltersInput", () => ({
  FiltersInput: ({ filters, onChange }: { filters: Filter[]; onChange: (filter: SelectedFilter) => void }) => (
    <div data-testid="filters-input" data-filters={filters.map((f) => f.filterName).join(",")}>
      <button onClick={() => onChange({ name: "status", value: "DOWN" })}>Select status DOWN</button>
      <button onClick={() => onChange({ name: "externalNetwork", value: "corp-network" })}>Select corp-network</button>
    </div>
  ),
}))

vi.mock("@/client/components/ListToolbar/SelectedFilters", () => ({
  SelectedFilters: ({
    selectedFilters,
    onDelete,
    onClear,
  }: {
    selectedFilters: SelectedFilter[]
    onDelete: (filter: SelectedFilter) => void
    onClear: () => void
  }) => (
    <div data-testid="selected-filters">
      {selectedFilters.map((f) => (
        <button key={f.name} onClick={() => onDelete(f)}>
          Remove {f.name}={f.value}
        </button>
      ))}
      <button onClick={onClear}>Clear all</button>
    </div>
  ),
}))

const makeRouter = (id: string, name = id, overrides: Partial<RouterListItem> = {}): RouterListItem => ({
  id,
  name,
  description: "",
  status: "ACTIVE",
  admin_state_up: true,
  project_id: "proj-1",
  routes: [],
  external_gateway_info: null,
  private_networks: [],
  ...overrides,
})

// router-1 has enriched external gateway + private network; router-2 has none
const mockRouters = [
  makeRouter("router-1", "edge-router", {
    external_gateway_info: {
      network_id: "net-ext-1",
      network_name: "corp-network",
      external_fixed_ips: [
        { subnet_id: "sub-1", ip_address: "10.0.0.1" },
        { subnet_id: "sub-2", ip_address: "2001:db8::1" },
      ],
    },
    private_networks: [{ network_id: "net-priv-1", network_name: "private-net" }],
  }),
  makeRouter("router-2", "internal-router"),
]

const LIST_ONLY_QUERY = { project_id: "proj-1" }

const createMockClient = (query: ReturnType<typeof vi.fn>) =>
  ({ network: { routers: { list: { query } } } }) as unknown as TrpcClient

// The list suspends on a promise (React `use`), so render inside an async act scope to let it resolve
const renderList = async (query = vi.fn().mockResolvedValue(mockRouters)) => {
  const client = createMockClient(query)
  await act(async () => {
    render(
      <I18nProvider i18n={i18n}>
        <PortalProvider>
          <Routers client={client} project="proj-1" />
        </PortalProvider>
      </I18nProvider>
    )
  })
  return { query }
}

const lastNavigateSearch = () => {
  const [opts] = mockNavigate.mock.calls[mockNavigate.mock.calls.length - 1]
  return opts.search({})
}

/** IDs of the rows the (mocked) container renders, in DOM order. */
const visibleRouterIds = () => screen.getAllByTestId(/^router-router-/).map((el) => el.getAttribute("data-testid"))

describe("Routers", () => {
  beforeEach(() => {
    i18n.activate("en")
    searchStore.params = {}
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  describe("Loading data", () => {
    it("shows a loading state until routers are loaded", async () => {
      await renderList(vi.fn(() => new Promise(() => {})))

      expect(await screen.findByText("Loading Routers...")).toBeInTheDocument()
      expect(screen.queryByTestId("router-list-container")).not.toBeInTheDocument()
    })

    it("renders the loaded routers and shows the count in the toolbar", async () => {
      await renderList()

      expect(await screen.findByTestId("router-router-1")).toHaveTextContent("edge-router")
      expect(screen.getByTestId("router-router-2")).toHaveTextContent("internal-router")
      expect(screen.getByText("Showing 2 routers")).toBeInTheDocument()
    })

    it("fetches the list once with only the project_id (search/filter/sort are client-side)", async () => {
      const { query } = await renderList()

      await screen.findByTestId("router-list-container")

      expect(query).toHaveBeenCalledTimes(1)
      expect(query).toHaveBeenCalledWith(LIST_ONLY_QUERY)
    })

    it("does not refetch when search, filter or sort change (client-side)", async () => {
      const user = userEvent.setup()
      const { query } = await renderList()
      await screen.findByTestId("router-list-container")

      await user.click(screen.getByRole("button", { name: "Select status DOWN" }))
      await act(async () => setUrlSearch({ status: "DOWN", sortBy: "external_network_name", search: "edge" }))

      expect(query).toHaveBeenCalledTimes(1)
    })

    it("does not render a create action (read-only)", async () => {
      await renderList()

      await screen.findByTestId("router-list-container")

      expect(screen.queryByRole("button", { name: /create router/i })).not.toBeInTheDocument()
    })
  })

  describe("Errors", () => {
    it("shows an inline error when listing is forbidden", async () => {
      const forbidden = new TRPCClientError("You are not allowed to list routers", {
        result: {
          error: {
            code: -32603,
            message: "You are not allowed to list routers",
            data: { code: "FORBIDDEN", httpStatus: 403 },
          },
        },
      } as never)
      await renderList(vi.fn().mockRejectedValue(forbidden))

      expect(
        await screen.findByText("You do not have the required permissions to view routers in this project.")
      ).toBeInTheDocument()
      expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
      expect(screen.queryByTestId("router-list-container")).not.toBeInTheDocument()
    })

    it("shows the error boundary fallback for other errors", async () => {
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
      await renderList(vi.fn().mockRejectedValue(new Error("Neutron is unavailable")))

      expect(await screen.findByText("Failed to Load Routers")).toBeInTheDocument()
      expect(screen.getByText("An unexpected error occurred. Try again.")).toBeInTheDocument()
      expect(screen.queryByText("Neutron is unavailable")).not.toBeInTheDocument()

      consoleError.mockRestore()
    })
  })

  describe("Retry", () => {
    it("loads the routers again when Try Again is clicked", async () => {
      const user = userEvent.setup()
      const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
      const query = vi.fn().mockRejectedValueOnce(new Error("Neutron is unavailable")).mockResolvedValue(mockRouters)
      await renderList(query)

      await user.click(await screen.findByRole("button", { name: "Try Again" }))

      expect(await screen.findByTestId("router-router-1")).toBeInTheDocument()
      expect(screen.queryByText("Failed to Load Routers")).not.toBeInTheDocument()
      expect(query).toHaveBeenCalledTimes(2)
      expect(query).toHaveBeenLastCalledWith(LIST_ONLY_QUERY)

      consoleError.mockRestore()
    })

    it("does not offer a retry for a forbidden list", async () => {
      const forbidden = new TRPCClientError("You are not allowed to list routers", {
        result: {
          error: {
            code: -32603,
            message: "You are not allowed to list routers",
            data: { code: "FORBIDDEN", httpStatus: 403 },
          },
        },
      } as never)
      await renderList(vi.fn().mockRejectedValue(forbidden))

      await screen.findByText("You do not have the required permissions to view routers in this project.")
      expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
    })
  })

  describe("Filters", () => {
    it("offers status and external network filters in the dropdown", async () => {
      await renderList()

      expect(await screen.findByTestId("filters-input")).toHaveAttribute("data-filters", "status,externalNetwork")
    })

    it("filters client-side by status and updates the URL", async () => {
      const user = userEvent.setup()
      const query = vi
        .fn()
        .mockResolvedValue([
          makeRouter("router-1", "edge-router"),
          makeRouter("router-2", "down-router", { status: "DOWN" }),
        ])
      await renderList(query)
      await screen.findByTestId("router-list-container")

      await user.click(screen.getByRole("button", { name: "Select status DOWN" }))

      expect(searchStore.params).toEqual({ status: "DOWN", page: undefined })
      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-2"]))
      expect(query).toHaveBeenCalledTimes(1)
    })

    it("filters client-side by external network and updates the URL", async () => {
      const user = userEvent.setup()
      await renderList()
      await screen.findByTestId("router-list-container")

      await user.click(screen.getByRole("button", { name: "Select corp-network" }))

      expect(searchStore.params).toEqual({ externalNetwork: "corp-network", page: undefined })
      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-1"]))
    })

    it("shows active filters as pills", async () => {
      searchStore.params = { status: "ACTIVE", externalNetwork: "corp-network" }
      await renderList()

      await screen.findByTestId("router-list-container")

      expect(screen.getByText("Remove status=ACTIVE")).toBeInTheDocument()
      expect(screen.getByText("Remove externalNetwork=corp-network")).toBeInTheDocument()
    })

    it("removes a single filter", async () => {
      const user = userEvent.setup()
      searchStore.params = { status: "ACTIVE", externalNetwork: "corp-network" }
      await renderList()
      await screen.findByTestId("router-list-container")

      await user.click(screen.getByRole("button", { name: "Remove status=ACTIVE" }))

      expect(searchStore.params).toEqual({ status: undefined, externalNetwork: "corp-network", page: undefined })
    })

    it("clears all filters but keeps the search term", async () => {
      const user = userEvent.setup()
      searchStore.params = { status: "ACTIVE", externalNetwork: "corp-network", search: "edge" }
      await renderList()
      await screen.findByTestId("router-list-container")

      await user.click(screen.getByRole("button", { name: "Clear all" }))

      expect(searchStore.params).toEqual({
        status: undefined,
        externalNetwork: undefined,
        page: undefined,
        search: "edge",
      })
    })

    it("shows filtered count when filters are active", async () => {
      searchStore.params = { externalNetwork: "corp-network" }
      await renderList()

      await screen.findByTestId("router-list-container")

      expect(screen.getByText("Showing 1 of 2 routers")).toBeInTheDocument()
    })
  })

  describe("Search", () => {
    it("filters client-side by search term and updates the URL on submit", async () => {
      const user = userEvent.setup()
      const { query } = await renderList()

      await screen.findByTestId("router-list-container")
      await user.type(screen.getByRole("searchbox"), "edge{enter}")

      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-1"]))
      expect(query).toHaveBeenCalledTimes(1)
      expect(mockNavigate).toHaveBeenLastCalledWith(expect.objectContaining({ replace: true }))
      expect(lastNavigateSearch()).toEqual({ search: "edge", page: undefined })
    })

    it("searches by external network name", async () => {
      searchStore.params = { search: "corp-network" }
      await renderList()

      await screen.findByTestId("router-list-container")

      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-1"]))
    })

    it("searches by external IP", async () => {
      searchStore.params = { search: "10.0.0.1" }
      await renderList()

      await screen.findByTestId("router-list-container")

      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-1"]))
    })

    it("searches by private network name", async () => {
      searchStore.params = { search: "private-net" }
      await renderList()

      await screen.findByTestId("router-list-container")

      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-1"]))
    })
  })

  describe("Sorting", () => {
    it("sorts by external network name ascending (empty last)", async () => {
      const routers = [
        makeRouter("router-a", "alpha", {
          external_gateway_info: { network_id: "n2", network_name: "corp", external_fixed_ips: [] },
          private_networks: [],
        }),
        makeRouter("router-b", "beta", {
          external_gateway_info: { network_id: "n1", network_name: "acme", external_fixed_ips: [] },
          private_networks: [],
        }),
        makeRouter("router-c", "gamma"),
      ]
      searchStore.params = { sortBy: "external_network_name", sortDirection: "asc" }
      await renderList(vi.fn().mockResolvedValue(routers))

      await screen.findByTestId("router-list-container")

      // acme < corp < "" (no external network sorts last)
      expect(visibleRouterIds()).toEqual(["router-router-b", "router-router-a", "router-router-c"])
    })

    it("sorts by external IP v4 ascending (empty last)", async () => {
      const routers = [
        makeRouter("router-a", "alpha", {
          external_gateway_info: {
            network_id: "n1",
            network_name: "net-a",
            external_fixed_ips: [{ subnet_id: "s1", ip_address: "192.168.1.1" }],
          },
          private_networks: [],
        }),
        makeRouter("router-b", "beta", {
          external_gateway_info: {
            network_id: "n2",
            network_name: "net-b",
            external_fixed_ips: [{ subnet_id: "s2", ip_address: "10.0.0.1" }],
          },
          private_networks: [],
        }),
        makeRouter("router-c", "gamma"),
      ]
      searchStore.params = { sortBy: "external_ip_v4", sortDirection: "asc" }
      await renderList(vi.fn().mockResolvedValue(routers))

      await screen.findByTestId("router-list-container")

      // "10.0.0.1" < "192.168.1.1" < "" (no IPv4 sorts last)
      expect(visibleRouterIds()).toEqual(["router-router-b", "router-router-a", "router-router-c"])
    })

    it("sorts by external IP v6 ascending (empty last)", async () => {
      const routers = [
        makeRouter("router-a", "alpha", {
          external_gateway_info: {
            network_id: "n1",
            network_name: "net-a",
            external_fixed_ips: [{ subnet_id: "s1", ip_address: "2001:db8::2" }],
          },
          private_networks: [],
        }),
        makeRouter("router-b", "beta", {
          external_gateway_info: {
            network_id: "n2",
            network_name: "net-b",
            external_fixed_ips: [{ subnet_id: "s2", ip_address: "2001:db8::1" }],
          },
          private_networks: [],
        }),
        makeRouter("router-c", "gamma"),
      ]
      searchStore.params = { sortBy: "external_ip_v6", sortDirection: "asc" }
      await renderList(vi.fn().mockResolvedValue(routers))

      await screen.findByTestId("router-list-container")

      // "2001:db8::1" < "2001:db8::2" < "" (no IPv6 sorts last)
      expect(visibleRouterIds()).toEqual(["router-router-b", "router-router-a", "router-router-c"])
    })

    it("uses only the first IP in the list for sorting when multiple IPs exist", async () => {
      const routers = [
        makeRouter("router-a", "alpha", {
          external_gateway_info: {
            network_id: "n1",
            network_name: "net-a",
            // first IPv4 is 10.0.0.2 (second is ignored for sort)
            external_fixed_ips: [
              { subnet_id: "s1", ip_address: "10.0.0.2" },
              { subnet_id: "s2", ip_address: "10.0.0.1" },
            ],
          },
          private_networks: [],
        }),
        makeRouter("router-b", "beta", {
          external_gateway_info: {
            network_id: "n2",
            network_name: "net-b",
            external_fixed_ips: [{ subnet_id: "s3", ip_address: "10.0.0.1" }],
          },
          private_networks: [],
        }),
      ]
      searchStore.params = { sortBy: "external_ip_v4", sortDirection: "asc" }
      await renderList(vi.fn().mockResolvedValue(routers))

      await screen.findByTestId("router-list-container")

      // router-b: "10.0.0.1" < router-a: "10.0.0.2" (first IP used, not sorted list)
      expect(visibleRouterIds()).toEqual(["router-router-b", "router-router-a"])
    })
  })

  describe("Empty state", () => {
    it.each([
      [{ search: "nomatch" }, "true"],
      [{ status: "ERROR" }, "true"],
      [{ externalNetwork: "some-net" }, "true"],
      [{}, "false"],
    ])("tells the container whether a filter is active (%j)", async (params, expected) => {
      searchStore.params = params
      await renderList(vi.fn().mockResolvedValue([]))

      expect(await screen.findByTestId("router-list-container")).toHaveAttribute("data-is-filtered", expected)
    })
  })

  describe("URL changes", () => {
    it("re-filters and updates the search input when the URL search params change (e.g. back/forward)", async () => {
      const { query } = await renderList()
      await screen.findByTestId("router-list-container")

      await act(async () => {
        setUrlSearch({ search: "internal" })
      })

      await waitFor(() => expect(visibleRouterIds()).toEqual(["router-router-2"]))
      expect(screen.getByRole("searchbox")).toHaveValue("internal")
      expect(query).toHaveBeenCalledTimes(1)
    })

    it("clears the search input when the search is removed from the URL", async () => {
      searchStore.params = { search: "edge" }
      await renderList()
      await screen.findByTestId("router-list-container")

      await act(async () => {
        setUrlSearch({})
      })

      await waitFor(() => {
        expect(screen.getByRole("searchbox")).toHaveValue("")
      })
    })

    it("does not refetch when only the page changes", async () => {
      const { query } = await renderList()
      await screen.findByTestId("router-list-container")

      await act(async () => {
        setUrlSearch({ page: 2 })
      })

      expect(query).toHaveBeenCalledTimes(1)
    })
  })

  describe("Pagination", () => {
    it("shows 50 routers per page", async () => {
      const manyRouters = Array.from({ length: 51 }, (_, i) => makeRouter(`router-${String(i).padStart(2, "0")}`))
      await renderList(vi.fn().mockResolvedValue(manyRouters))

      const container = await screen.findByTestId("router-list-container")

      expect(container).toHaveAttribute("data-total-pages", "2")
      expect(container).toHaveAttribute("data-current-page", "1")
      expect(screen.getAllByTestId(/^router-router-/).length).toBe(50)
    })

    it("shows the page from the URL", async () => {
      searchStore.params = { page: 2 }
      const manyRouters = Array.from({ length: 51 }, (_, i) => makeRouter(`router-${String(i).padStart(2, "0")}`))
      await renderList(vi.fn().mockResolvedValue(manyRouters))

      const container = await screen.findByTestId("router-list-container")

      expect(container).toHaveAttribute("data-current-page", "2")
      // Only 1 router on the last page
      expect(screen.getAllByTestId(/^router-router-/).length).toBe(1)
    })

    it("updates the page in the URL on page change", async () => {
      const user = userEvent.setup()
      // Enough routers for a second page, otherwise the out-of-range reset navigates back to page 1
      const manyRouters = Array.from({ length: 51 }, (_, i) => makeRouter(`router-${i}`))
      await renderList(vi.fn().mockResolvedValue(manyRouters))

      const container = await screen.findByTestId("router-list-container")
      await user.click(screen.getByRole("button", { name: "Go to page 2" }))

      expect(lastNavigateSearch()).toEqual({ page: 2 })
      expect(container).toHaveAttribute("data-current-page", "2")
    })

    it("resets to the first page when the page in the URL is out of range", async () => {
      searchStore.params = { page: 5 }
      await renderList()

      await screen.findByTestId("router-list-container")

      await waitFor(() => {
        expect(lastNavigateSearch()).toEqual({ page: undefined })
      })
    })
  })
})
