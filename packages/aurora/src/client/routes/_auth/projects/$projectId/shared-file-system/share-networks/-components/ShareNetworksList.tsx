import { useMemo, useState, useRef, useEffect } from "react"
import { useSearch, useNavigate } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import { i18n } from "@lingui/core"
import { Stack, DataGridToolbar, SearchInput, Status } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { SortInput } from "@/client/components/ListToolbar/SortInput"
import { FiltersInput } from "@/client/components/ListToolbar/FiltersInput"
import { SelectedFilters } from "@/client/components/ListToolbar/SelectedFilters"
import type { Filter, SelectedFilter } from "@/client/components/ListToolbar/types"
import { formatRelativeTime } from "@/client/utils/formatRelativeTime"
import type { ShareNetworksSearchParams } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/index"
import {
  SHARE_NETWORK_SORT_KEYS,
  SHARE_NETWORK_STATUS_FILTER_VALUES,
  SHARE_NETWORK_FILTER_OTHER,
  filterShareNetworks,
  sortShareNetworks,
  type ShareNetworkSortKey,
  type ShareNetworkStatusFilter,
} from "./utils/shareNetworkListUtils"
import { ShareNetworkListContainer } from "./ShareNetworkListContainer"

interface ShareNetworksListProps {
  projectId: string
}

const isStatusFilter = (value: string): value is ShareNetworkStatusFilter =>
  (SHARE_NETWORK_STATUS_FILTER_VALUES as readonly string[]).includes(value)

export const ShareNetworksList = ({ projectId }: ShareNetworksListProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const searchParams = useSearch({ strict: false }) as ShareNetworksSearchParams

  const { data, isLoading, isFetching, error, dataUpdatedAt, refetch } =
    trpcReact.sharedFileSystem.listShareNetworks.useQuery(
      { project_id: projectId },
      { enabled: Boolean(projectId), retry: false }
    )

  const shareNetworks = data ?? []

  // URL-derived state
  const searchTerm = searchParams.search ?? ""
  const sortBy: ShareNetworkSortKey = searchParams.sortBy ?? "name"
  const sortDirection = searchParams.sortDirection ?? "asc"
  const filters = { status: searchParams.status }

  const updateSearch = (update: Partial<ShareNetworksSearchParams>) => {
    navigate({
      search: ((prev: ShareNetworksSearchParams) => ({ ...prev, ...update })) as unknown as true,
      replace: true,
      // Only the query string changes: keep the scroll position (the router scrolls to top by default)
      resetScroll: false,
    })
  }

  // Sort options
  const sortOptions = [
    { label: t`Name`, value: "name" },
    { label: t`Subnet Count`, value: "subnet_count" },
    { label: t`Created`, value: "created_at" },
  ]

  // Filter definitions
  const filterDefinitions = useMemo((): Filter[] => {
    return [
      {
        displayName: t`Status`,
        filterName: "status",
        values: [...SHARE_NETWORK_STATUS_FILTER_VALUES] as string[],
        valueLabels: {
          active: t`Active`,
          error: t`Error`,
          network_change: t`Network Change`,
          [SHARE_NETWORK_FILTER_OTHER]: t`Other`,
        },
      },
    ]
  }, [t])

  // Selected filters
  const selectedFilters: SelectedFilter[] = [...(filters.status ? [{ name: "status", value: filters.status }] : [])]

  const handleFilterSelect = ({ name, value }: SelectedFilter) => {
    if (name === "status" && isStatusFilter(value)) {
      updateSearch({ status: value })
    }
  }

  const handleFilterRemove = ({ name }: SelectedFilter) => {
    updateSearch({ [name]: undefined })
  }

  const handleFiltersClear = () => {
    updateSearch({ status: undefined })
  }

  // Search input with local mirror and debounce
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm)
  const debounceTimer = useRef<number | undefined>(undefined)
  const submittedSearchTerm = useRef(searchTerm)

  const handleSearchChange = (term: string) => {
    updateSearch({ search: term || undefined })
  }

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  useEffect(() => {
    if (searchTerm === submittedSearchTerm.current) return
    clearTimeout(debounceTimer.current)
    submittedSearchTerm.current = searchTerm
    setLocalSearchTerm(searchTerm)
  }, [searchTerm])

  // Visible rows
  const visibleShareNetworks = useMemo(
    () => sortShareNetworks(filterShareNetworks(shareNetworks, searchTerm, filters), sortBy, sortDirection),
    [shareNetworks, searchTerm, filters.status, sortBy, sortDirection]
  )

  const isFiltered = Boolean(searchTerm.trim()) || Boolean(filters.status)

  // 403: show an error Status instead of the toolbar and grid
  if (error?.data?.code === "FORBIDDEN") {
    return (
      <Status
        status="error"
        code={403}
        title={t`Insufficient Permissions`}
        body={<Trans>You do not have the required permissions to view share networks in this project.</Trans>}
      />
    )
  }

  const matchingCount = visibleShareNetworks.length
  const totalCount = shareNetworks.length
  const lastUpdatedText = dataUpdatedAt && !isFetching ? formatRelativeTime(dataUpdatedAt, i18n.locale) : null

  return (
    <Stack direction="vertical" className="juno-pattern-datagrid-outer">
      <Stack direction="vertical" className="juno-pattern-datagrid-header">
        {/* Zone 1 */}
        <Stack distribution="end" alignment="center" gap="2" className="pb-2">
          <SortInput
            options={sortOptions}
            sortBy={sortBy}
            sortDirection={sortDirection}
            selectClassName="min-w-45"
            selectWidth="auto"
            onSortByChange={(v) => {
              const validated = SHARE_NETWORK_SORT_KEYS.includes(v as ShareNetworkSortKey)
                ? (v as ShareNetworkSortKey)
                : "name"
              updateSearch({ sortBy: validated })
            }}
            onSortDirectionChange={(dir) => updateSearch({ sortDirection: dir })}
          />
        </Stack>

        {/* Zone 2 — filters + search + active filter pills */}
        <DataGridToolbar>
          <Stack direction="vertical" gap="2">
            <Stack distribution="between">
              <FiltersInput
                filters={filterDefinitions}
                onChange={handleFilterSelect}
                selectClassName="sm:min-w-40"
                comboboxClassName="sm:min-w-40"
              />
              <SearchInput
                placeholder={t`Search…`}
                data-testid="searchbar"
                value={localSearchTerm}
                onInput={(e: React.FormEvent<HTMLInputElement>) => {
                  const v = e.currentTarget.value
                  setLocalSearchTerm(v)
                  clearTimeout(debounceTimer.current)
                  debounceTimer.current = window.setTimeout(() => {
                    submittedSearchTerm.current = v
                    handleSearchChange(v)
                  }, 500)
                }}
                onSearch={(v) => {
                  clearTimeout(debounceTimer.current)
                  const term = typeof v === "string" ? v : ""
                  submittedSearchTerm.current = term
                  handleSearchChange(term)
                }}
                onClear={() => {
                  clearTimeout(debounceTimer.current)
                  setLocalSearchTerm("")
                  submittedSearchTerm.current = ""
                  handleSearchChange("")
                }}
              />
            </Stack>
            {selectedFilters.length > 0 && (
              <SelectedFilters
                selectedFilters={selectedFilters}
                filters={filterDefinitions}
                onDelete={handleFilterRemove}
                onClear={handleFiltersClear}
              />
            )}
          </Stack>
        </DataGridToolbar>
        {/* Zone 3 — item count + last-updated; no refresh (E1) */}
        {!isLoading && !error && (
          <DataGridToolbar>
            <Stack distribution="between" alignment="center" className="text-theme-light text-sm">
              <span>
                {isFiltered ? (
                  <Trans>
                    Showing {matchingCount} of {totalCount} share networks
                  </Trans>
                ) : (
                  <Trans>Showing {matchingCount} share networks</Trans>
                )}
              </span>
              {lastUpdatedText && (
                <span>
                  <Trans>Last updated: {lastUpdatedText}</Trans>
                </span>
              )}
            </Stack>
          </DataGridToolbar>
        )}
      </Stack>

      <ShareNetworkListContainer
        shareNetworks={visibleShareNetworks}
        isLoading={isLoading}
        error={error ? { code: error.data?.code } : null}
        isFiltered={isFiltered}
        onRetry={() => void refetch()}
      />
    </Stack>
  )
}
