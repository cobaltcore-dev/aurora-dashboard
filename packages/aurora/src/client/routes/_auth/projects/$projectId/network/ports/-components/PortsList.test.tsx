import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { TRPCClientError } from "@trpc/client"
import { trpcReact } from "@/client/trpcClient"
import type { PortListItem } from "@/server/Network/types/port"
import { Ports } from "./PortsList"

// Mocked URL search params as a small external store, so navigate() re-renders like the real route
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
      state: { location: { pathname: "/projects/proj-1/network/ports", searchStr: "", hash: "" } },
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

vi.mock("@/client/trpcClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/client/trpcClient")>()
  return {
    ...actual,
    trpcReact: {
      network: {
        ports: {
          list: { useQuery: vi.fn() },
        },
      },
    },
  }
})

vi.mock("./PortListContainer", () => ({
  PortListContainer: ({
    ports,
    hasSearch,
    isNetworkScoped,
    currentPage,
    totalPages,
    onPageChange,
  }: {
    ports?: PortListItem[]
    hasSearch?: boolean
    isNetworkScoped?: boolean
    currentPage?: number
    totalPages?: number
    onPageChange?: (page: number) => void
  }) => (
    <div
      data-testid="port-list-container"
      data-has-search={String(Boolean(hasSearch))}
      data-network-scoped={String(Boolean(isNetworkScoped))}
      data-current-page={currentPage}
      data-total-pages={totalPages}
    >
      {ports?.map((port) => (
        <div key={port.id} data-testid={`port-${port.id}`}>
          {port.name}
        </div>
      ))}
      <button onClick={() => onPageChange?.(2)}>Go to page 2</button>
    </div>
  ),
}))

const makePort = (id: string, name = id): PortListItem => ({
  id,
  name,
  description: "",
  network_id: "net-1",
  mac_address: "fa:16:3e:50:a2:79",
  admin_state_up: true,
  status: "ACTIVE",
  device_id: "",
  device_owner: "",
  fixed_ips: [],
  security_groups: [],
  allowed_address_pairs: [],
  project_id: "proj-1",
})

const mockPorts = [makePort("port-1", "edge-port"), makePort("port-2", "internal-port")]

type MockQueryResult = Partial<{
  data: PortListItem[]
  isLoading: boolean
  isError: boolean
  error: Error | null
  dataUpdatedAt: number
  isFetching: boolean
  refetch: ReturnType<typeof vi.fn>
}>

const createMockQueryResult = (overrides: MockQueryResult = {}): MockQueryResult => ({
  data: mockPorts,
  isLoading: false,
  isError: false,
  error: null,
  dataUpdatedAt: Date.now(),
  isFetching: false,
  refetch: vi.fn(),
  ...overrides,
})

const mockUseQuery = () => trpcReact.network.ports.list.useQuery as ReturnType<typeof vi.fn>

// Synchronous render — useQuery is mocked so the component never suspends
const renderList = (queryResult: MockQueryResult = {}, networkId?: string) => {
  mockUseQuery().mockReturnValue(createMockQueryResult(queryResult))
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <Ports project="proj-1" networkId={networkId} />
      </PortalProvider>
    </I18nProvider>
  )
}

const lastNavigateSearch = () => {
  const [opts] = mockNavigate.mock.calls[mockNavigate.mock.calls.length - 1]
  return opts.search({})
}

/** Testids of the rendered port rows, in DOM order (to assert client-side sorting). */
const renderedPortIds = () =>
  Array.from(document.querySelectorAll('[data-testid^="port-port-"]')).map((el) => el.getAttribute("data-testid"))

describe("Ports", () => {
  beforeEach(() => {
    i18n.activate("en")
    searchStore.params = {}
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  describe("Loading data", () => {
    it("shows a loading state while the query is in flight", () => {
      renderList({ isLoading: true, data: undefined })

      expect(screen.getByText("Loading Ports...")).toBeInTheDocument()
      expect(screen.queryByTestId("port-list-container")).not.toBeInTheDocument()
    })

    it("renders the loaded ports and shows the count in the toolbar", () => {
      renderList()

      expect(screen.getByTestId("port-port-1")).toHaveTextContent("edge-port")
      expect(screen.getByTestId("port-port-2")).toHaveTextContent("internal-port")
      expect(screen.getByText("Showing 2 ports")).toBeInTheDocument()
    })

    it("passes the project and no network scope to the query", () => {
      renderList()

      expect(screen.getByTestId("port-list-container")).toBeInTheDocument()
      expect(mockUseQuery()).toHaveBeenCalledWith(
        { project_id: "proj-1", network_id: undefined },
        expect.objectContaining({ staleTime: 5 * 60 * 1000 })
      )
    })

    it("applies the search and sort from the URL client-side, not via the query", () => {
      searchStore.params = { search: "edge", sortBy: "status", sortDirection: "desc" }
      renderList()

      // The fetch is unaffected by sort/search; they are applied in memory
      expect(mockUseQuery()).toHaveBeenCalledWith({ project_id: "proj-1", network_id: undefined }, expect.anything())
      expect(screen.getByRole("searchbox")).toHaveValue("edge")
      // "edge" matches only port-1
      expect(screen.getByTestId("port-port-1")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-2")).not.toBeInTheDocument()
    })

    it("does not render a create action (read-only)", () => {
      renderList()

      expect(screen.queryByRole("button", { name: /create port/i })).not.toBeInTheDocument()
    })
  })

  describe("Network scope", () => {
    it("fetches only the ports of the given network", () => {
      renderList({}, "net-1")

      expect(mockUseQuery()).toHaveBeenCalledWith({ project_id: "proj-1", network_id: "net-1" }, expect.anything())
    })

    it("tells the container that the list is scoped to a network", () => {
      renderList({}, "net-1")

      expect(screen.getByTestId("port-list-container")).toHaveAttribute("data-network-scoped", "true")
    })

    it("does not filter by network in the global view", () => {
      renderList()

      expect(screen.getByTestId("port-list-container")).toHaveAttribute("data-network-scoped", "false")
      expect(mockUseQuery().mock.calls[0][0].network_id).toBeUndefined()
    })
  })

  describe("Sorting", () => {
    it("sorts client-side when the URL sort changes, without refetching", async () => {
      const ports = [makePort("port-a", "beta"), makePort("port-b", "alpha")]
      renderList({ data: ports })

      // Default: name ascending → alpha (port-b) before beta (port-a)
      expect(renderedPortIds()).toEqual(["port-port-b", "port-port-a"])

      await act(async () => {
        setUrlSearch({ sortBy: "name", sortDirection: "desc" })
      })

      expect(renderedPortIds()).toEqual(["port-port-a", "port-port-b"])
    })

    it("sorts by network name", async () => {
      const ports = [
        { ...makePort("port-a"), network_name: "zeta-net" },
        { ...makePort("port-b"), network_name: "alpha-net" },
        { ...makePort("port-c"), network_name: "beta-net" },
      ]
      renderList({ data: ports })

      await act(async () => {
        setUrlSearch({ sortBy: "network", sortDirection: "asc" })
      })

      expect(renderedPortIds()).toEqual(["port-port-b", "port-port-c", "port-port-a"])
    })

    it("sorts by first IPv6 fixed IP address", async () => {
      const ports = [
        {
          ...makePort("port-a"),
          fixed_ips: [{ subnet_id: "sub-1", ip_address: "2001:db8::3", ip_version: 6 as const }],
        },
        {
          ...makePort("port-b"),
          fixed_ips: [{ subnet_id: "sub-2", ip_address: "2001:db8::1", ip_version: 6 as const }],
        },
        { ...makePort("port-c"), fixed_ips: [] },
      ]
      renderList({ data: ports })

      await act(async () => {
        setUrlSearch({ sortBy: "fixed_ip_v6", sortDirection: "asc" })
      })

      // Empty comes first (no IPv6), then ascending address order
      expect(renderedPortIds()).toEqual(["port-port-c", "port-port-b", "port-port-a"])
    })

    it("uses only the first IPv6 address when a port has multiple fixed IPs", async () => {
      const ports = [
        {
          ...makePort("port-a"),
          fixed_ips: [
            { subnet_id: "sub-1", ip_address: "10.0.0.1", ip_version: 4 as const },
            { subnet_id: "sub-2", ip_address: "2001:db8::z", ip_version: 6 as const },
            { subnet_id: "sub-3", ip_address: "2001:db8::a", ip_version: 6 as const },
          ],
        },
        {
          ...makePort("port-b"),
          fixed_ips: [{ subnet_id: "sub-4", ip_address: "2001:db8::m", ip_version: 6 as const }],
        },
      ]
      renderList({ data: ports })

      await act(async () => {
        setUrlSearch({ sortBy: "fixed_ip_v6", sortDirection: "asc" })
      })

      // port-a's first IPv6 is "2001:db8::z" (the second fixed_ip), port-b has "2001:db8::m"
      // lexically: ::m < ::z → port-b first
      expect(renderedPortIds()).toEqual(["port-port-b", "port-port-a"])
    })

    it("sorts by first IPv4 fixed IP address", async () => {
      const ports = [
        {
          ...makePort("port-a"),
          fixed_ips: [{ subnet_id: "sub-1", ip_address: "192.168.0.3", ip_version: 4 as const }],
        },
        {
          ...makePort("port-b"),
          fixed_ips: [{ subnet_id: "sub-2", ip_address: "10.0.0.1", ip_version: 4 as const }],
        },
        { ...makePort("port-c"), fixed_ips: [] },
      ]
      renderList({ data: ports })

      await act(async () => {
        setUrlSearch({ sortBy: "fixed_ip_v4", sortDirection: "asc" })
      })

      // Empty comes first (no IPv4), then ascending address order (numeric: 10 < 192)
      expect(renderedPortIds()).toEqual(["port-port-c", "port-port-b", "port-port-a"])
    })

    it("uses only the first IPv4 address when a port has multiple fixed IPs", async () => {
      const ports = [
        {
          ...makePort("port-a"),
          fixed_ips: [
            { subnet_id: "sub-1", ip_address: "10.0.0.9", ip_version: 4 as const },
            { subnet_id: "sub-2", ip_address: "10.0.0.1", ip_version: 4 as const },
          ],
        },
        {
          ...makePort("port-b"),
          fixed_ips: [{ subnet_id: "sub-3", ip_address: "10.0.0.5", ip_version: 4 as const }],
        },
      ]
      renderList({ data: ports })

      await act(async () => {
        setUrlSearch({ sortBy: "fixed_ip_v4", sortDirection: "asc" })
      })

      // port-a's first IPv4 is 10.0.0.9, port-b has 10.0.0.5; numerically 10.0.0.5 < 10.0.0.9 → port-b first
      expect(renderedPortIds()).toEqual(["port-port-b", "port-port-a"])
    })
  })

  describe("Errors", () => {
    it("shows a page-level info message when listing is forbidden", () => {
      const forbidden = new TRPCClientError("You are not allowed to list ports", {
        result: {
          error: {
            code: -32603,
            message: "You are not allowed to list ports",
            data: { code: "FORBIDDEN", httpStatus: 403 },
          },
        },
      } as never)
      renderList({ isLoading: false, isError: true, error: forbidden, data: undefined })

      expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
      expect(
        screen.getByText("You do not have the required permissions to view ports in this project.")
      ).toBeInTheDocument()
      // The raw BFF message is not surfaced, and it is not shown as a red error state
      expect(screen.queryByText("You are not allowed to list ports")).not.toBeInTheDocument()
      expect(screen.queryByText("Failed to Load Ports")).not.toBeInTheDocument()
      expect(screen.queryByTestId("port-list-container")).not.toBeInTheDocument()
    })

    it("shows the error state for other errors", () => {
      renderList({ isLoading: false, isError: true, error: new Error("Neutron is unavailable"), data: undefined })

      expect(screen.getByText("Failed to Load Ports")).toBeInTheDocument()
      expect(screen.getByText("An unexpected error occurred. Try again.")).toBeInTheDocument()
      expect(screen.queryByText("Neutron is unavailable")).not.toBeInTheDocument()
    })
  })

  describe("Retry", () => {
    it("calls refetch when Try Again is clicked", async () => {
      const user = userEvent.setup()
      const mockRefetch = vi.fn()
      renderList({
        isLoading: false,
        isError: true,
        error: new Error("Neutron is unavailable"),
        data: undefined,
        refetch: mockRefetch,
      })

      expect(screen.getByText("Failed to Load Ports")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Try Again" }))

      expect(mockRefetch).toHaveBeenCalledTimes(1)
    })

    it("does not offer a retry for a forbidden list", () => {
      const forbidden = new TRPCClientError("You are not allowed to list ports", {
        result: {
          error: {
            code: -32603,
            message: "You are not allowed to list ports",
            data: { code: "FORBIDDEN", httpStatus: 403 },
          },
        },
      } as never)
      renderList({ isLoading: false, isError: true, error: forbidden, data: undefined })

      expect(screen.getByText("Insufficient Permissions")).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Try Again" })).not.toBeInTheDocument()
    })
  })

  describe("Search", () => {
    it("filters client-side and updates the URL on submit, without refetching", async () => {
      const user = userEvent.setup()
      renderList()

      await user.type(screen.getByRole("searchbox"), "edge{enter}")

      // "edge" matches only port-1; filtering is in memory
      await waitFor(() => {
        expect(screen.queryByTestId("port-port-2")).not.toBeInTheDocument()
      })
      expect(screen.getByTestId("port-port-1")).toBeInTheDocument()
      // The URL still reflects the search for shareable links / back-forward
      expect(mockNavigate).toHaveBeenLastCalledWith(expect.objectContaining({ replace: true }))
      expect(lastNavigateSearch()).toEqual({ search: "edge", page: undefined })
    })
  })

  describe("Status filter", () => {
    it("filters by the status from the URL, client-side without refetching", () => {
      searchStore.params = { status: "ACTIVE" }
      const ports = [
        { ...makePort("port-1", "active-port"), status: "ACTIVE" },
        { ...makePort("port-2", "down-port"), status: "DOWN" },
      ]
      renderList({ data: ports })

      expect(screen.getByTestId("port-port-1")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-2")).not.toBeInTheDocument()
      // Status filtering is in memory: the query params to the server are unaffected
      expect(mockUseQuery()).toHaveBeenCalledWith({ project_id: "proj-1", network_id: undefined }, expect.anything())
    })

    it("shows the active status as a removable pill", () => {
      searchStore.params = { status: "ACTIVE" }
      renderList()

      // The active status renders as a pill value
      expect(screen.getByText("ACTIVE")).toBeInTheDocument()
    })
  })

  describe("Network filter", () => {
    it("filters by the network name from the URL, client-side without refetching", () => {
      searchStore.params = { network: "net-alpha" }
      const ports = [
        { ...makePort("port-1"), network_name: "net-alpha" },
        { ...makePort("port-2"), network_name: "net-beta" },
      ]
      renderList({ data: ports })

      expect(screen.getByTestId("port-port-1")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-2")).not.toBeInTheDocument()
      // Network filtering is in memory: the query params to the server are unaffected
      expect(mockUseQuery()).toHaveBeenCalledWith({ project_id: "proj-1", network_id: undefined }, expect.anything())
    })

    it("combines with the status filter when both are set", () => {
      searchStore.params = { network: "net-alpha", status: "ACTIVE" }
      const ports = [
        { ...makePort("port-1"), network_name: "net-alpha", status: "ACTIVE" },
        { ...makePort("port-2"), network_name: "net-alpha", status: "DOWN" },
        { ...makePort("port-3"), network_name: "net-beta", status: "ACTIVE" },
      ]
      renderList({ data: ports })

      // Only the port that matches both filters is shown
      expect(screen.getByTestId("port-port-1")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-2")).not.toBeInTheDocument()
      expect(screen.queryByTestId("port-port-3")).not.toBeInTheDocument()
    })

    it("shows the active network filter as a removable pill", () => {
      searchStore.params = { network: "net-alpha" }
      const ports = [{ ...makePort("port-1"), network_name: "net-alpha" }]
      renderList({ data: ports })

      expect(screen.getByText("net-alpha")).toBeInTheDocument()
    })
  })

  describe("Empty state", () => {
    it("tells the container whether a search is applied", () => {
      searchStore.params = { search: "nomatch" }
      renderList({ data: [] })

      expect(screen.getByTestId("port-list-container")).toHaveAttribute("data-has-search", "true")
    })

    it("reports no search without a search term", () => {
      renderList({ data: [] })

      expect(screen.getByTestId("port-list-container")).toHaveAttribute("data-has-search", "false")
    })
  })

  describe("URL changes", () => {
    it("updates the search input and filters when the URL changes (e.g. back/forward), without refetching", async () => {
      renderList()

      await act(async () => {
        setUrlSearch({ search: "internal" })
      })

      await waitFor(() => {
        expect(screen.getByRole("searchbox")).toHaveValue("internal")
      })
      // "internal" matches only port-2
      expect(screen.getByTestId("port-port-2")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-1")).not.toBeInTheDocument()
    })

    it("clears the search input when the search is removed from the URL", async () => {
      searchStore.params = { search: "edge" }
      renderList()

      await act(async () => {
        setUrlSearch({})
      })

      await waitFor(() => {
        expect(screen.getByRole("searchbox")).toHaveValue("")
      })
    })

    it("does not refetch when only the page changes", async () => {
      const mockRefetch = vi.fn()
      renderList({ refetch: mockRefetch })

      await act(async () => {
        setUrlSearch({ page: 2 })
      })

      expect(mockRefetch).not.toHaveBeenCalled()
    })
  })

  describe("Pagination", () => {
    it("shows 50 ports per page", () => {
      const manyPorts = Array.from({ length: 51 }, (_, i) => makePort(`port-${i}`))
      renderList({ data: manyPorts })

      const container = screen.getByTestId("port-list-container")

      expect(container).toHaveAttribute("data-total-pages", "2")
      expect(container).toHaveAttribute("data-current-page", "1")
      expect(screen.getByTestId("port-port-0")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-50")).not.toBeInTheDocument()
    })

    it("shows the page from the URL", () => {
      searchStore.params = { page: 2 }
      const manyPorts = Array.from({ length: 51 }, (_, i) => makePort(`port-${i}`))
      renderList({ data: manyPorts })

      const container = screen.getByTestId("port-list-container")

      expect(container).toHaveAttribute("data-current-page", "2")
      expect(screen.getByTestId("port-port-50")).toBeInTheDocument()
      expect(screen.queryByTestId("port-port-0")).not.toBeInTheDocument()
    })

    it("updates the page in the URL on page change", async () => {
      const user = userEvent.setup()
      // Enough ports for a second page, otherwise the out-of-range reset navigates back to page 1
      const manyPorts = Array.from({ length: 51 }, (_, i) => makePort(`port-${i}`))
      renderList({ data: manyPorts })

      const container = screen.getByTestId("port-list-container")
      await user.click(screen.getByRole("button", { name: "Go to page 2" }))

      expect(lastNavigateSearch()).toEqual({ page: 2 })
      expect(container).toHaveAttribute("data-current-page", "2")
    })

    it("resets to the first page when the page in the URL is out of range", async () => {
      searchStore.params = { page: 5 }
      renderList()

      await waitFor(() => {
        expect(lastNavigateSearch()).toEqual({ page: undefined })
      })
    })
  })
})
