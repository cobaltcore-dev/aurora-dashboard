import { use, Suspense, useState, useRef, useEffect, useCallback, useMemo, useDeferredValue } from "react"
import { useSearch, useNavigate } from "@tanstack/react-router"
import { ErrorBoundary } from "react-error-boundary"
import { Trans, useLingui } from "@lingui/react/macro"
import { TRPCClientError } from "@trpc/client"
import { trpcClient, TrpcClient } from "@/client/trpcClient"
import { Button, Message, Stack, DataGridToolbar, SearchInput, Status } from "@cloudoperators/juno-ui-components"
import type { RouterListItem } from "@/server/Network/types/router"
import { SortInput } from "@/client/components/ListToolbar/SortInput"
import { FiltersInput } from "@/client/components/ListToolbar/FiltersInput"
import { SelectedFilters } from "@/client/components/ListToolbar/SelectedFilters"
import { Filter, SelectedFilter, SortSettings } from "@/client/components/ListToolbar/types"
import type { RoutersSearchParams } from "@/client/routes/_auth/projects/$projectId/network/routers/index"
import { RouterListContainer } from "./RouterListContainer"

const PAGE_SIZE = 50

/** Neutron router statuses offered in the status filter. */
const ROUTER_STATUS_VALUES = ["ACTIVE", "DOWN", "ERROR"]

type RouterSortKey = "name" | "status" | "external_network_name" | "external_ip_v4" | "external_ip_v6"

interface RoutersProps {
  client: TrpcClient
  project: string
}

type RequiredSortSettings = {
  options: SortSettings["options"]
  sortBy: RouterSortKey
  sortDirection: "asc" | "desc"
}

type RoutersResult = { routers: RouterListItem[]; forbidden?: boolean; unauthorized?: boolean }

/** Returns the external network display string (name, then id, then "") for a router. */
const getExternalNetworkDisplay = (router: RouterListItem): string => {
  const info = router.external_gateway_info
  if (!info) return ""
  return info.network_name ?? info.network_id ?? ""
}

/** Returns the first IPv4 external fixed IP, or "". */
const getFirstExternalIpV4 = (router: RouterListItem): string => {
  const ips = router.external_gateway_info?.external_fixed_ips
  if (!ips) return ""
  return ips.find((ip) => ip.ip_address?.includes("."))?.ip_address ?? ""
}

/** Returns the first IPv6 external fixed IP, or "". */
const getFirstExternalIpV6 = (router: RouterListItem): string => {
  const ips = router.external_gateway_info?.external_fixed_ips
  if (!ips) return ""
  return ips.find((ip) => ip.ip_address?.includes(":"))?.ip_address ?? ""
}

/** Attention-first status order: ERROR → DOWN → ACTIVE. Unknown statuses sort last. */
const STATUS_ORDER: Record<string, number> = { ERROR: 0, DOWN: 1, ACTIVE: 2 }

/** Client-side sort for routers. Empty string values sort last in ascending order. */
function applyClientSort(
  routers: RouterListItem[],
  sortBy: RouterSortKey,
  sortDirection: "asc" | "desc"
): RouterListItem[] {
  const direction = sortDirection === "desc" ? -1 : 1

  if (sortBy === "status") {
    return [...routers].sort((a, b) => {
      const ao = STATUS_ORDER[a.status] ?? 3
      const bo = STATUS_ORDER[b.status] ?? 3
      return direction * (ao - bo)
    })
  }

  const getKey = (router: RouterListItem): string => {
    switch (sortBy) {
      case "external_network_name":
        return getExternalNetworkDisplay(router)
      case "external_ip_v4":
        return getFirstExternalIpV4(router)
      case "external_ip_v6":
        return getFirstExternalIpV6(router)
      default:
        return router.name
    }
  }

  return [...routers].sort((a, b) => {
    const av = getKey(a)
    const bv = getKey(b)
    // Empty values sort last in ascending (after everything that has a value)
    if (!av && bv) return 1
    if (av && !bv) return -1
    return direction * av.localeCompare(bv)
  })
}

/** Client-side search: matches id, name, description, external network name/id, all external IPs, and private network names/ids. */
function matchesSearch(router: RouterListItem, searchTerm: string): boolean {
  const term = searchTerm.trim().toLowerCase()
  if (!term) return true

  const info = router.external_gateway_info
  const fields: (string | undefined)[] = [
    router.id,
    router.name,
    router.description,
    info?.network_name,
    info?.network_id,
    ...(info?.external_fixed_ips?.map((ip) => ip.ip_address) ?? []),
    ...(router.private_networks?.map((pn) => pn.network_name) ?? []),
    ...(router.private_networks?.map((pn) => pn.network_id) ?? []),
  ]
  return fields.some((field) => (field ?? "").toLowerCase().includes(term))
}

/** Client-side filter: search + status + external network. */
function filterRouters(
  routers: RouterListItem[],
  searchTerm: string,
  statusFilter: string,
  externalNetworkFilter: string
): RouterListItem[] {
  return routers.filter((router) => {
    if (!matchesSearch(router, searchTerm)) return false
    if (statusFilter && router.status !== statusFilter) return false
    if (externalNetworkFilter && getExternalNetworkDisplay(router) !== externalNetworkFilter) return false
    return true
  })
}

/** Fetches every router visible to the project once. Search/filter/sort are applied client-side. */
const createRoutersPromise = (client: TrpcClient, project: string): Promise<RoutersResult> => {
  return client.network.routers.list
    .query({ project_id: project })
    .then((routers) => ({ routers }))
    .catch((err: unknown) => {
      if (err instanceof TRPCClientError && err.data?.code === "FORBIDDEN") {
        return { routers: [], forbidden: true }
      }
      if (err instanceof TRPCClientError && err.data?.code === "UNAUTHORIZED") {
        return { routers: [], unauthorized: true }
      }
      throw err
    })
}

/** Full-document redirect to sign-in (not a client navigate) so AuthProvider re-checks the session on
 *  reload; a client navigate keeps its stale cached user and bounces straight back to this list.
 *  Terminates the server session first so the landing route does not immediately send the user back. */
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

function RoutersContent({
  routersPromise,
  searchTerm,
  setSearchTerm,
  statusFilter,
  externalNetworkFilter,
  sortSettings,
  handleSortChange,
  onFilterSelect,
  onFilterRemove,
  onFiltersClear,
  currentPage,
  onPageChange,
  isStale,
}: {
  routersPromise: Promise<RoutersResult>
  searchTerm: string
  setSearchTerm: (term: string) => void
  statusFilter: string
  externalNetworkFilter: string
  sortSettings: RequiredSortSettings
  handleSortChange: (settings: SortSettings) => void
  onFilterSelect: (filter: SelectedFilter) => void
  onFilterRemove: (filter: SelectedFilter) => void
  onFiltersClear: () => void
  currentPage: number
  onPageChange: (page: number) => void
  /** True while the shown routers are from the previous query and the next one is still loading */
  isStale: boolean
}) {
  const { t } = useLingui()
  const { routers, forbidden, unauthorized } = use(routersPromise)
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm)
  const debounceTimer = useRef<number | undefined>(undefined)
  // Last term this input sent to the URL, so only external URL changes (back/forward, links) overwrite the input
  const submittedSearchTerm = useRef(searchTerm)

  const submitSearchTerm = (term: string) => {
    clearTimeout(debounceTimer.current)
    submittedSearchTerm.current = term
    setSearchTerm(term)
  }

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  useEffect(() => {
    if (searchTerm === submittedSearchTerm.current) return
    clearTimeout(debounceTimer.current)
    submittedSearchTerm.current = searchTerm
    setLocalSearchTerm(searchTerm)
  }, [searchTerm])

  // Compute dynamic external network filter values from loaded data
  const externalNetworkValues = useMemo(
    () => [...new Set(routers.map(getExternalNetworkDisplay).filter(Boolean))].sort(),
    [routers]
  )

  // Search, filters and sort all run client-side over the single list response, with no refetch.
  const visibleRouters = useMemo(
    () =>
      applyClientSort(
        filterRouters(routers, searchTerm, statusFilter, externalNetworkFilter),
        sortSettings.sortBy,
        sortSettings.sortDirection
      ),
    [routers, searchTerm, statusFilter, externalNetworkFilter, sortSettings.sortBy, sortSettings.sortDirection]
  )

  const totalPages = Math.max(1, Math.ceil(visibleRouters.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedRouters = visibleRouters.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const matchingCount = visibleRouters.length
  const totalCount = routers.length

  useEffect(() => {
    if (!isStale && currentPage > totalPages) onPageChange(1)
  }, [isStale, totalPages, currentPage, onPageChange])

  if (unauthorized) return <UnauthorizedRedirect />

  if (forbidden) {
    return (
      <Message variant="info" title={t`Insufficient Permissions`}>
        <Trans>You do not have the required permissions to view routers in this project.</Trans>
      </Message>
    )
  }

  const filterDefinitions: Filter[] = [
    { displayName: t`Status`, filterName: "status", values: ROUTER_STATUS_VALUES },
    { displayName: t`External Network`, filterName: "externalNetwork", values: externalNetworkValues },
  ]
  const selectedFilters: SelectedFilter[] = [
    ...(statusFilter ? [{ name: "status", value: statusFilter }] : []),
    ...(externalNetworkFilter ? [{ name: "externalNetwork", value: externalNetworkFilter }] : []),
  ]
  const isFiltered = Boolean(searchTerm.trim()) || selectedFilters.length > 0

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
          onSortByChange={(v) => handleSortChange({ ...sortSettings, sortBy: v })}
          onSortDirectionChange={(dir) => handleSortChange({ ...sortSettings, sortDirection: dir })}
        />
      </Stack>

      {/* Zone 2 — filters, search, active filter pills */}
      <DataGridToolbar>
        <Stack direction="vertical" gap="2">
          <Stack distribution="between" alignment="center">
            <FiltersInput
              filters={filterDefinitions}
              selectClassName="sm:min-w-40"
              comboboxClassName="sm:min-w-60"
              comboboxOptionClassName="[&>span]:break-all"
              onChange={onFilterSelect}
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
              filters={filterDefinitions}
              onDelete={onFilterRemove}
              onClear={onFiltersClear}
            />
          )}
        </Stack>
      </DataGridToolbar>

      {/* Zone 3 — item count */}
      <DataGridToolbar>
        <Stack distribution="between" alignment="center" className="text-theme-light text-sm">
          <span>
            {isFiltered ? (
              <Trans>
                Showing {matchingCount} of {totalCount} routers
              </Trans>
            ) : (
              <Trans>Showing {matchingCount} routers</Trans>
            )}
          </span>
        </Stack>
      </DataGridToolbar>

      <RouterListContainer
        routers={paginatedRouters}
        isFiltered={isFiltered}
        currentPage={safePage}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </>
  )
}

export const Routers = ({ client, project }: RoutersProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const searchParams = useSearch({ strict: false }) as RoutersSearchParams

  // The URL is the single source of truth for search, filters and sort, so back/forward navigation
  // and links with different search params update the controls and the client-side view.
  const searchTerm = searchParams.search ?? ""
  const statusFilter = searchParams.status ?? ""
  const externalNetworkFilter = searchParams.externalNetwork ?? ""
  const sortBy: RouterSortKey = (searchParams.sortBy as RouterSortKey) || "name"
  const sortDirection = searchParams.sortDirection || "asc"
  const currentPage = searchParams.page ?? 1

  const sortSettings: RequiredSortSettings = {
    options: [
      { label: t`Name`, value: "name" },
      { label: t`Status`, value: "status" },
      { label: t`External Network`, value: "external_network_name" },
      { label: t`External IP (IPv4)`, value: "external_ip_v4" },
      { label: t`External IP (IPv6)`, value: "external_ip_v6" },
    ],
    sortBy,
    sortDirection,
  }

  // Bumped by "Try Again" to create a fresh query with the same parameters
  const [retryCount, setRetryCount] = useState(0)

  // The list is fetched once per project; search, filter and sort changes do NOT refetch.
  const routersPromise = useMemo(
    () => createRoutersPromise(client, project),
    // retryCount is not used in the factory, it only forces a new promise on "Try Again"
    [client, project, retryCount]
  )
  // Keeps the current list (and the search input) on screen while a fresh query loads (retry / project change),
  // instead of falling back to the Suspense loading state
  const deferredRoutersPromise = useDeferredValue(routersPromise)
  const isStale = deferredRoutersPromise !== routersPromise

  const updateSearch = (update: Partial<RoutersSearchParams>) => {
    navigate({
      search: ((prev: RoutersSearchParams) => ({ ...prev, ...update })) as unknown as true,
      replace: true,
    })
  }

  const handleSortChange = (newSortSettings: SortSettings) => {
    updateSearch({
      sortBy: (newSortSettings.sortBy?.toString() || "name") as RouterSortKey,
      sortDirection: newSortSettings.sortDirection || "asc",
      page: undefined,
    })
  }

  const handleSearchChange = (term: string) => {
    updateSearch({ search: term || undefined, page: undefined })
  }

  const handleFilterSelect = ({ name, value }: SelectedFilter) => {
    if (name === "status") updateSearch({ status: value || undefined, page: undefined })
    if (name === "externalNetwork") updateSearch({ externalNetwork: value || undefined, page: undefined })
  }

  const handleFilterRemove = ({ name }: SelectedFilter) => {
    if (name === "status") updateSearch({ status: undefined, page: undefined })
    if (name === "externalNetwork") updateSearch({ externalNetwork: undefined, page: undefined })
  }

  const handleFiltersClear = () => {
    updateSearch({ status: undefined, externalNetwork: undefined, page: undefined })
  }

  const handlePageChange = useCallback(
    (page: number) => {
      navigate({
        search: ((prev: RoutersSearchParams) => ({
          ...prev,
          page: page === 1 ? undefined : page,
        })) as unknown as true,
      })
    },
    [navigate]
  )

  return (
    <div className="relative">
      <ErrorBoundary
        // Resets the boundary whenever the query changes: on "Try Again" and when the project changes.
        // Keyed on the deferred promise, so the reset happens together with the render that uses the new query.
        resetKeys={[deferredRoutersPromise]}
        fallbackRender={() => (
          <Status
            status="error"
            title={t`Failed to Load Routers`}
            body={t`An unexpected error occurred. Try again.`}
            action={
              <Button onClick={() => setRetryCount((count) => count + 1)}>
                <Trans>Try Again</Trans>
              </Button>
            }
          />
        )}
      >
        <Suspense fallback={<Status status="progress" title={t`Loading Routers...`} />}>
          <RoutersContent
            routersPromise={deferredRoutersPromise}
            searchTerm={searchTerm}
            setSearchTerm={handleSearchChange}
            statusFilter={statusFilter}
            externalNetworkFilter={externalNetworkFilter}
            sortSettings={sortSettings}
            handleSortChange={handleSortChange}
            onFilterSelect={handleFilterSelect}
            onFilterRemove={handleFilterRemove}
            onFiltersClear={handleFiltersClear}
            currentPage={currentPage}
            onPageChange={handlePageChange}
            isStale={isStale}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
