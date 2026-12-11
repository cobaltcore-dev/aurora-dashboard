import { useState, useRef, useEffect, useCallback, useMemo } from "react"
import { useSearch, useNavigate } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import { TRPCClientError } from "@trpc/client"
import { trpcReact, trpcClient } from "@/client/trpcClient"
import { Button, Stack, DataGridToolbar, SearchInput, Status } from "@cloudoperators/juno-ui-components"
import type { PortListItem } from "@/server/Network/types/port"
import { SortInput } from "@/client/components/ListToolbar/SortInput"
import { FiltersInput } from "@/client/components/ListToolbar/FiltersInput"
import { SelectedFilters } from "@/client/components/ListToolbar/SelectedFilters"
import { Filter, SortSettings } from "@/client/components/ListToolbar/types"
import type { PortsSearchParams } from "@/client/routes/_auth/projects/$projectId/network/ports/index"
import { PortListContainer } from "./PortListContainer"
import { i18n } from "@lingui/core"
import { formatRelativeTime } from "@/client/utils/formatRelativeTime"

const PAGE_SIZE = 50

/** Neutron port statuses offered in the status filter. */
const PORT_STATUS_VALUES = ["ACTIVE", "DOWN", "BUILD", "ERROR"]

/** The sort keys the list offers. */
type PortSortKey = "name" | "status" | "device_owner" | "network" | "fixed_ip_v4" | "fixed_ip_v6"

interface PortsProps {
  project: string
  /**
   * Scopes the list to the ports of one network (e.g. a "Ports" tab in the network details view).
   * The Network column is hidden then, as it would show the same network in every row.
   */
  networkId?: string
}

type RequiredSortSettings = {
  options: SortSettings["options"]
  sortBy: PortSortKey
  sortDirection: "asc" | "desc"
}

/** Fields the search matches, mirroring the BFF's `filterPortsBySearchTerm`. */
const searchableValues = (port: PortListItem): Array<string | undefined> => [
  port.id,
  port.name,
  port.description,
  port.network_id,
  port.network_name,
  port.mac_address,
  port.device_id,
  port.device_owner,
  ...port.fixed_ips.flatMap((fixedIp) => [fixedIp.ip_address, fixedIp.subnet_id, fixedIp.subnet_name]),
]

/** Case-insensitive substring search across everything the list shows. */
const filterPorts = (ports: PortListItem[], searchTerm: string): PortListItem[] => {
  const term = searchTerm.trim().toLowerCase()
  if (!term) return ports
  return ports.filter((port) => searchableValues(port).some((value) => value?.toLowerCase().includes(term)))
}

/** Exact status match; no filter when status is empty. */
const filterByStatus = (ports: PortListItem[], status: string): PortListItem[] =>
  status ? ports.filter((port) => port.status === status) : ports

/** Exact network-name match; no filter when network is empty. */
const filterByNetwork = (ports: PortListItem[], network: string): PortListItem[] =>
  network ? ports.filter((port) => port.network_name === network) : ports

const sortValue = (port: PortListItem, key: PortSortKey): string => {
  switch (key) {
    case "status":
      return port.status
    case "device_owner":
      return port.device_owner
    case "name":
      return port.name
    case "network":
      return port.network_name ?? port.network_id ?? ""
    case "fixed_ip_v4":
      return port.fixed_ips.find((ip) => ip.ip_version === 4)?.ip_address ?? ""
    case "fixed_ip_v6":
      return port.fixed_ips.find((ip) => ip.ip_version === 6)?.ip_address ?? ""
  }
}

/** Stable client-side sort on the selected key and direction (natural order for embedded numbers). */
const sortPorts = (ports: PortListItem[], sortBy: PortSortKey, sortDirection: "asc" | "desc"): PortListItem[] => {
  const factor = sortDirection === "desc" ? -1 : 1
  return [...ports].sort(
    (a, b) =>
      factor *
      sortValue(a, sortBy).localeCompare(sortValue(b, sortBy), undefined, { numeric: true, sensitivity: "base" })
  )
}

/** Full-document redirect to sign-in (not a client navigate) so AuthProvider re-checks the session on
 *  reload; a client navigate keeps its stale cached user and bounces straight back to this list.
 *  Terminates the server session first (matching AuthProvider's expiry handler) so the landing route
 *  does not immediately send the user back on a still-valid BFF token. */
function UnauthorizedRedirect() {
  useEffect(() => {
    const { pathname, search, hash } = window.location
    const redirect = encodeURIComponent(pathname + search + hash)
    trpcClient.auth.terminateUserSession
      .mutate()
      .catch(() => {})
      .finally(() => {
        window.location.replace(`/?redirect=${redirect}`)
      })
  }, [])
  return null
}

function PortsContent({
  ports,
  dataUpdatedAt,
  isFetching,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  networkFilter,
  onNetworkChange,
  sortSettings,
  onSortChange,
  currentPage,
  onPageChange,
  isNetworkScoped,
}: {
  ports: PortListItem[]
  dataUpdatedAt: number
  isFetching: boolean
  searchTerm: string
  onSearchChange: (term: string) => void
  statusFilter: string
  onStatusChange: (status: string | undefined) => void
  networkFilter: string
  onNetworkChange: (network: string | undefined) => void
  sortSettings: RequiredSortSettings
  onSortChange: (settings: SortSettings) => void
  currentPage: number
  onPageChange: (page: number) => void
  isNetworkScoped: boolean
}) {
  const { t } = useLingui()

  // Local input value for instant typing. The URL (searchTerm) stays the source of truth and is updated
  // debounced for shareable links; filtering uses the local value so results update on every keystroke.
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm)
  const debounceTimer = useRef<number | undefined>(undefined)
  // Last term this input sent to the URL, so only external URL changes (back/forward, links) overwrite the input
  const submittedSearchTerm = useRef(searchTerm)

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  useEffect(() => {
    if (searchTerm === submittedSearchTerm.current) return
    clearTimeout(debounceTimer.current)
    submittedSearchTerm.current = searchTerm
    setLocalSearchTerm(searchTerm)
  }, [searchTerm])

  const submitSearchTerm = (term: string) => {
    clearTimeout(debounceTimer.current)
    submittedSearchTerm.current = term
    onSearchChange(term)
  }

  // Unique network names present in the loaded list, used to populate the network filter dropdown.
  // Sorted alphabetically; ports without a network_name are excluded from the filter values.
  const networkNames = useMemo(
    () =>
      [...new Set(ports.map((p) => p.network_name).filter((n): n is string => Boolean(n)))].sort((a, b) =>
        a.localeCompare(b, undefined, { sensitivity: "base" })
      ),
    [ports]
  )

  const visiblePorts = useMemo(
    () =>
      sortPorts(
        filterByNetwork(filterByStatus(filterPorts(ports, localSearchTerm), statusFilter), networkFilter),
        sortSettings.sortBy,
        sortSettings.sortDirection
      ),
    [ports, localSearchTerm, statusFilter, networkFilter, sortSettings.sortBy, sortSettings.sortDirection]
  )

  const totalPages = Math.max(1, Math.ceil(visiblePorts.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedPorts = visiblePorts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const isFiltered = Boolean(localSearchTerm.trim()) || Boolean(statusFilter) || Boolean(networkFilter)
  const matchingCount = visiblePorts.length
  const totalCount = ports.length
  const lastUpdatedText = dataUpdatedAt && !isFetching ? formatRelativeTime(dataUpdatedAt, i18n.locale) : null

  // Reset to page 1 when the URL's page is past the end of the current (filtered) result
  useEffect(() => {
    if (currentPage > totalPages) onPageChange(1)
  }, [currentPage, totalPages, onPageChange])

  const availableFilters: Filter[] = [
    { displayName: t`Status`, filterName: "status", values: PORT_STATUS_VALUES, supportsMultiValue: false },
    { displayName: t`Network`, filterName: "network", values: networkNames, supportsMultiValue: false },
  ]
  const selectedFilters = [
    ...(statusFilter ? [{ name: "status", value: statusFilter }] : []),
    ...(networkFilter ? [{ name: "network", value: networkFilter }] : []),
  ]

  const handleFilterChange = (selected: { name: string; value: string }) => {
    if (selected.name === "status") onStatusChange(selected.value || undefined)
    if (selected.name === "network") onNetworkChange(selected.value || undefined)
  }

  const handleFilterDelete = (filter: { name: string; value: string }) => {
    if (filter.name === "status") onStatusChange(undefined)
    if (filter.name === "network") onNetworkChange(undefined)
  }

  return (
    <>
      {/* Zone 1 — sort, no background */}
      <Stack distribution="end" alignment="center" gap="2" className="pb-2">
        <SortInput
          options={sortSettings.options}
          sortBy={sortSettings.sortBy}
          sortDirection={sortSettings.sortDirection}
          selectClassName="min-w-45"
          selectWidth="auto"
          onSortByChange={(v) => onSortChange({ ...sortSettings, sortBy: v })}
          onSortDirectionChange={(dir) => onSortChange({ ...sortSettings, sortDirection: dir })}
        />
      </Stack>

      {/* Zone 2 — filter, search, active filter pills */}
      <DataGridToolbar>
        <Stack direction="vertical" gap="2">
          <Stack distribution="between" alignment="center">
            <FiltersInput
              filters={availableFilters}
              selectClassName="sm:min-w-40"
              comboboxClassName="sm:min-w-60"
              comboboxOptionClassName="[&>span]:break-all"
              onChange={handleFilterChange}
            />
            <SearchInput
              placeholder={t`Search...`}
              data-testid="searchbar"
              value={localSearchTerm}
              onInput={(e: React.FormEvent<HTMLInputElement>) => {
                const v = e.currentTarget.value
                setLocalSearchTerm(v)
                clearTimeout(debounceTimer.current)
                debounceTimer.current = window.setTimeout(() => submitSearchTerm(v), 500)
              }}
              onSearch={(v) => submitSearchTerm(typeof v === "string" ? v : "")}
              onClear={() => {
                setLocalSearchTerm("")
                submitSearchTerm("")
              }}
            />
          </Stack>
          {selectedFilters.length > 0 && (
            <SelectedFilters
              selectedFilters={selectedFilters}
              filters={availableFilters}
              onDelete={handleFilterDelete}
              onClear={() => {
                onStatusChange(undefined)
                onNetworkChange(undefined)
              }}
            />
          )}
        </Stack>
      </DataGridToolbar>

      {/* Zone 3 — item count + last-updated */}
      <DataGridToolbar>
        <Stack distribution="between" alignment="center" className="text-theme-light text-sm">
          <span>
            {isFiltered ? (
              <Trans>
                Showing {matchingCount} of {totalCount} ports
              </Trans>
            ) : (
              <Trans>Showing {matchingCount} ports</Trans>
            )}
          </span>
          {lastUpdatedText && (
            <span>
              <Trans>Last updated: {lastUpdatedText}</Trans>
            </span>
          )}
        </Stack>
      </DataGridToolbar>

      <PortListContainer
        ports={paginatedPorts}
        hasSearch={Boolean(localSearchTerm.trim())}
        hasStatusFilter={Boolean(statusFilter)}
        hasNetworkFilter={Boolean(networkFilter)}
        isNetworkScoped={isNetworkScoped}
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </>
  )
}

export const Ports = ({ project, networkId }: PortsProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const searchParams = useSearch({ strict: false }) as PortsSearchParams

  // The URL is the single source of truth for search, sort and page. They drive client-side transforms
  // of the already-fetched list, so back/forward navigation and shared links stay in sync without refetching.
  const searchTerm = searchParams.search ?? ""
  const statusFilter = searchParams.status ?? ""
  const networkFilter = searchParams.network ?? ""
  const sortBy: PortSortKey = searchParams.sortBy || "name"
  const sortDirection = searchParams.sortDirection || "asc"
  const currentPage = searchParams.page ?? 1

  const sortSettings: RequiredSortSettings = {
    options: [
      { label: t`Name`, value: "name" },
      { label: t`Status`, value: "status" },
      { label: t`Device Owner`, value: "device_owner" },
      { label: t`Network`, value: "network" },
      { label: t`IPv4 Address`, value: "fixed_ip_v4" },
      { label: t`IPv6 Address`, value: "fixed_ip_v6" },
    ],
    sortBy,
    sortDirection,
  }

  // staleTime: data is considered fresh for 5 minutes; navigating away and back within that window
  // shows the cached list instantly with no background refetch.
  const {
    data: ports = [],
    isLoading,
    isError,
    error,
    dataUpdatedAt,
    isFetching,
    refetch,
  } = trpcReact.network.ports.list.useQuery(
    { project_id: project, network_id: networkId },
    { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false, retry: false }
  )

  const handleSortChange = (newSortSettings: SortSettings) => {
    navigate({
      search: ((prev: PortsSearchParams) => ({
        ...prev,
        sortBy: (newSortSettings.sortBy?.toString() || "name") as PortSortKey,
        sortDirection: newSortSettings.sortDirection || "asc",
        page: undefined,
      })) as unknown as true,
      replace: true,
    })
  }

  const handleSearchChange = (term: string) => {
    navigate({
      search: ((prev: PortsSearchParams) => ({
        ...prev,
        search: term || undefined,
        page: undefined,
      })) as unknown as true,
      replace: true,
    })
  }

  const handleStatusChange = (status: string | undefined) => {
    navigate({
      search: ((prev: PortsSearchParams) => ({
        ...prev,
        status: status || undefined,
        page: undefined,
      })) as unknown as true,
      replace: true,
    })
  }

  const handleNetworkChange = (network: string | undefined) => {
    navigate({
      search: ((prev: PortsSearchParams) => ({
        ...prev,
        network: network || undefined,
        page: undefined,
      })) as unknown as true,
      replace: true,
    })
  }

  const handlePageChange = useCallback(
    (page: number) => {
      navigate({
        search: ((prev: PortsSearchParams) => ({
          ...prev,
          page: page === 1 ? undefined : page,
        })) as unknown as true,
      })
    },
    [navigate]
  )

  if (isLoading) return <Status status="progress" title={t`Loading Ports...`} />

  if (isError && error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED") {
    return <UnauthorizedRedirect />
  }

  if (isError && error instanceof TRPCClientError && error.data?.code === "FORBIDDEN") {
    return (
      <Status
        status="error"
        title={t`Insufficient Permissions`}
        body={t`You do not have the required permissions to view ports in this project.`}
      />
    )
  }

  if (isError) {
    return (
      <Status
        status="error"
        title={t`Failed to Load Ports`}
        body={t`An unexpected error occurred. Try again.`}
        action={
          <Button onClick={() => refetch()}>
            <Trans>Try Again</Trans>
          </Button>
        }
      />
    )
  }

  return (
    <PortsContent
      ports={ports}
      dataUpdatedAt={dataUpdatedAt}
      isFetching={isFetching}
      searchTerm={searchTerm}
      onSearchChange={handleSearchChange}
      statusFilter={statusFilter}
      onStatusChange={handleStatusChange}
      networkFilter={networkFilter}
      onNetworkChange={handleNetworkChange}
      sortSettings={sortSettings}
      onSortChange={handleSortChange}
      currentPage={currentPage}
      onPageChange={handlePageChange}
      isNetworkScoped={Boolean(networkId)}
    />
  )
}
