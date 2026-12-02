import { useState, useEffect, useRef, startTransition } from "react"
import { Plural, Trans, useLingui } from "@lingui/react/macro"
import { plural } from "@lingui/core/macro"
import { SortInput } from "@/client/components/ListToolbar/SortInput"
import { SortSettings } from "@/client/components/ListToolbar/types"
import { ContainerSummary } from "@/server/Storage/types/swift"
import { trpcReact } from "@/client/trpcClient"
import {
  Button,
  Checkbox,
  DataGridToolbar,
  PopupMenu,
  PopupMenuItem,
  PopupMenuOptions,
  PopupMenuToggle,
  SearchInput,
  Status,
  Stack,
  toast,
} from "@cloudoperators/juno-ui-components"
import { formatBytesBinary } from "@/client/utils/formatBytes"
import { parseSwiftDate } from "@/client/utils/formatSwiftDate"
import { ContainerTableView } from "./ContainerTableView"
import {
  getContainerCreatedToast,
  getContainerCreateErrorToast,
  getContainerCreatedWithWarningToast,
  getContainerEmptiedToast,
  getContainerEmptyErrorToast,
  getContainerDeletedToast,
  getContainerDeleteErrorToast,
  getContainerUpdatedToast,
  getContainerUpdateErrorToast,
  getContainerAclUpdatedToast,
  getContainerAclUpdateErrorToast,
  getContainerVersioningUpdatedToast,
  getContainerVersioningUpdateErrorToast,
  getContainerStaticWebsiteUpdatedToast,
  getContainerStaticWebsiteUpdateErrorToast,
  getContainersEmptyCompleteToast,
} from "./ContainerToastNotifications"
import { ContainerLimitsTooltip } from "./ContainerLimitsTooltip"
import { EmptyContainersModal } from "./EmptyContainersModal"
import { useNavigate } from "@tanstack/react-router"
import { Route } from "../../../$provider/$storageType/"
import { useProjectId } from "@/client/hooks/useProjectId"
import { useSwiftPermissions } from "../hooks/useSwiftPermissions"

export const SwiftContainers = () => {
  const { t, i18n } = useLingui()
  const projectId = useProjectId()
  const navigate = useNavigate({ from: Route.fullPath })

  // Sort and search state are persisted in the URL so they survive navigation,
  // browser back/forward, and deep links.
  const { sortBy, sortDirection, search: searchParam = "" } = Route.useSearch()

  const { permissions } = useSwiftPermissions(projectId)
  // The only bulk action today is the destructive Empty — show the selection
  // column and Zone 3 controls only when the user has that permission.
  const hasAnyBulkAction = permissions.canEmptyContainer

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [emptyAllModalOpen, setEmptyAllModalOpen] = useState(false)
  const [selectedContainers, setSelectedContainers] = useState<string[]>([])

  // Local mirror of the committed search term so typing stays responsive while
  // the URL commit is debounced (see Zone 2 SearchInput below).
  const [localSearchTerm, setLocalSearchTerm] = useState(searchParam)
  const debounceTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  // Keep the input in sync when the committed search term changes from outside
  // the input — browser back/forward, deep links, or programmatic navigation —
  // so the field never drifts from the URL-backed filter state. When the change
  // originated from our own debounced commit, searchParam already equals
  // localSearchTerm, so this is a no-op and won't disturb the caret.
  useEffect(() => {
    setLocalSearchTerm(searchParam)
  }, [searchParam])

  const handleCreateSuccess = (containerName: string) => {
    const { message, ...options } = getContainerCreatedToast(containerName)
    toast.success(message, options)
  }

  const handleCreatePartialSuccess = (containerName: string, reason: string) => {
    const { message, ...options } = getContainerCreatedWithWarningToast(containerName, reason)
    toast.warning(message, options)
  }

  const handleCreateContainerError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerCreateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleEmptySuccess = (containerName: string, deletedCount: number) => {
    const { message, ...options } = getContainerEmptiedToast(containerName, deletedCount)
    toast.success(message, options)
  }

  const handleEmptyError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerEmptyErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleDeleteSuccess = (containerName: string) => {
    const { message, ...options } = getContainerDeletedToast(containerName)
    toast.success(message, options)
  }

  const handleDeleteError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerDeleteErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handlePropertiesSuccess = (containerName: string) => {
    const { message, ...options } = getContainerUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handlePropertiesError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleAclSuccess = (containerName: string) => {
    const { message, ...options } = getContainerAclUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleAclError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerAclUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleVersioningSuccess = (containerName: string) => {
    const { message, ...options } = getContainerVersioningUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleVersioningError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerVersioningUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleStaticWebsiteSuccess = (containerName: string) => {
    const { message, ...options } = getContainerStaticWebsiteUpdatedToast(containerName)
    toast.success(message, options)
  }

  const handleStaticWebsiteError = (containerName: string, errorMessage: string) => {
    const { message, ...options } = getContainerStaticWebsiteUpdateErrorToast(containerName, errorMessage)
    toast.error(message, options)
  }

  const handleEmptyAllComplete = ({
    emptiedCount,
    totalDeleted,
    errors,
  }: {
    emptiedCount: number
    totalDeleted: number
    errors: string[]
  }) => {
    if (errors.length === 0) {
      setSelectedContainers([])
    } else {
      // Extract the container name from each error string formatted as "<containerName>: <message>".
      // Using exact name extraction avoids the false-positive substring match that
      // errorMessage.includes(containerName) would produce (e.g. "foo" matched inside "foobar" error).
      const failedContainerNames = new Set(errors.map((e) => e.split(": ")[0]))
      setSelectedContainers((prev) => prev.filter((name) => failedContainerNames.has(name)))
    }

    const { message, severity, ...options } = getContainersEmptyCompleteToast(emptiedCount, totalDeleted, errors)
    toast[severity](message, options)
  }

  const sortSettings: SortSettings = {
    options: [
      { label: t`Container Name`, value: "name" },
      { label: t`Object Count`, value: "count" },
      { label: t`Total Size`, value: "bytes" },
      { label: t`Last Modified`, value: "last_modified" },
    ],
    sortBy: sortBy ?? "name",
    sortDirection: sortDirection ?? "asc",
  }

  // Fetch containers from tRPC
  const {
    data: containers,
    isLoading,
    error,
  } = trpcReact.storage.swift.listContainers.useQuery({
    project_id: projectId,
    format: "json",
  })

  // Fetch account metadata for quota information
  const { data: accountInfo } = trpcReact.storage.swift.getAccountMetadata.useQuery({
    project_id: projectId,
  })

  // Fetch Swift service info
  const { data: serviceInfo } = trpcReact.storage.swift.getServiceInfo.useQuery()

  // Sort containers based on sort settings
  const sortContainers = (containers: ContainerSummary[]): ContainerSummary[] => {
    return [...containers].sort((a, b) => {
      let comparison: number

      switch (sortBy ?? "name") {
        case "name":
          comparison = a.name.localeCompare(b.name)
          break
        case "count":
          comparison = a.count - b.count
          break
        case "bytes":
          comparison = a.bytes - b.bytes
          break
        case "last_modified": {
          // Both missing → equal (keeps the comparator transitive); exactly one
          // missing → push it to the end.
          if (!a.last_modified && !b.last_modified) return 0
          if (!a.last_modified || !b.last_modified) {
            return a.last_modified ? -1 : 1
          }
          // #1236: Swift listing timestamps are UTC without a "Z" — parse them as
          // UTC so the ordering is correct (matters near DST boundaries). If a
          // (non-empty) value can't be parsed, treat the pair as equal so the
          // order is left untouched (matches the old NaN behaviour).
          const at = parseSwiftDate(a.last_modified)?.getTime()
          const bt = parseSwiftDate(b.last_modified)?.getTime()
          comparison = at == null || bt == null ? 0 : at - bt
          break
        }
        default:
          comparison = a.name.localeCompare(b.name)
      }

      return (sortDirection ?? "asc") === "desc" ? -comparison : comparison
    })
  }

  // Filter containers based on search term
  const filteredContainers = (containers || []).filter((container) =>
    container.name.toLowerCase().includes(searchParam.toLowerCase())
  )

  // Apply sorting to filtered containers
  const sortedContainers = sortContainers(filteredContainers)

  const handleSearchChange = (term: string | number | string[] | undefined) => {
    const value = typeof term === "string" ? term : ""
    startTransition(() => {
      navigate({
        search: (prev) => ({ ...prev, search: value || undefined }),
      })
    })
  }

  const handleSortChange = (newSortSettings: SortSettings) => {
    const resolvedSortBy = (newSortSettings.sortBy?.toString() || "name") as
      "name" | "count" | "bytes" | "last_modified"
    const resolvedDirection = (newSortSettings.sortDirection || "asc") as "asc" | "desc"
    startTransition(() => {
      navigate({
        search: (prev) => ({
          ...prev,
          sortBy: resolvedSortBy,
          sortDirection: resolvedDirection,
        }),
      })
    })
  }

  // Handle loading state
  if (isLoading) {
    return <Status status="progress" title={t`Loading Containers...`} />
  }

  // Handle error state
  if (error) {
    return <Status status="error" title={t`Error Loading Containers`} body={error.message} />
  }

  // Calculate quota information
  const bytesUsed = accountInfo?.bytesUsed || 0
  const quotaBytes = accountInfo?.quotaBytes || 0
  const remainingBytes = quotaBytes > 0 ? quotaBytes - bytesUsed : 0

  // Resolve selected ContainerSummary objects from the full unfiltered list so
  // the modal always operates on what was actually selected — not the filtered
  // subset currently visible in the table.
  const selectedContainerSummaries = (containers || []).filter((c) => selectedContainers.includes(c.name))
  const hasSelection = selectedContainerSummaries.length > 0
  const selectedCount = selectedContainerSummaries.length

  const totalCount = (containers || []).length
  const filteredCount = filteredContainers.length
  const isFiltered = filteredCount !== totalCount

  // Select-all operates on the currently displayed (filtered + sorted) rows.
  const displayedNames = sortedContainers.map((c) => c.name)
  const allSelected = displayedNames.length > 0 && displayedNames.every((n) => selectedContainers.includes(n))
  const someSelected = displayedNames.some((n) => selectedContainers.includes(n))

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedContainers((prev) => prev.filter((n) => !displayedNames.includes(n)))
    } else {
      setSelectedContainers((prev) => [...new Set([...prev, ...displayedNames])])
    }
  }

  return (
    <div className="relative">
      <Stack direction="vertical">
        {/* Zone 1 — sort controls and the create action (plain Stack, no background) */}
        <Stack distribution="end" alignment="center" gap="2" className="pb-2">
          <Stack gap="0.5" alignment="center">
            <SortInput
              options={sortSettings.options}
              sortBy={sortSettings.sortBy}
              sortDirection={sortSettings.sortDirection ?? "asc"}
              selectClassName="min-w-45"
              onSortByChange={(v) =>
                handleSortChange({ ...sortSettings, sortBy: v, sortDirection: sortSettings.sortDirection })
              }
              onSortDirectionChange={(dir) => handleSortChange({ ...sortSettings, sortDirection: dir })}
            />
          </Stack>
          {permissions.canCreateContainer && (
            <Button variant="primary" className="whitespace-nowrap" onClick={() => setCreateModalOpen(true)}>
              <Trans>Create Container</Trans>
            </Button>
          )}
        </Stack>

        {/* Zone 2 — search (+ filter pills). DataGridToolbar provides the background.
            Swift containers expose no filterable dimensions yet, so there is no
            FiltersInput / SelectedFilters here. When filter dimensions are added,
            add FiltersInput alongside the search (switch the inner Stack to
            distribution="between") and render SelectedFilters below, using
            applyFilterSelection from urlHelpers for merge logic. */}
        <DataGridToolbar>
          <Stack direction="vertical" gap="2">
            <Stack distribution="end" alignment="center">
              <SearchInput
                placeholder={t`Search...`}
                data-testid="searchbar"
                value={localSearchTerm}
                onInput={(e: React.FormEvent<HTMLInputElement>) => {
                  const v = e.currentTarget.value
                  setLocalSearchTerm(v)
                  clearTimeout(debounceTimer.current)
                  debounceTimer.current = window.setTimeout(() => handleSearchChange(v), 500)
                }}
                onSearch={(v) => {
                  clearTimeout(debounceTimer.current)
                  handleSearchChange(typeof v === "string" ? v : "")
                }}
                onClear={() => {
                  clearTimeout(debounceTimer.current)
                  setLocalSearchTerm("")
                  handleSearchChange("")
                }}
              />
            </Stack>
          </Stack>
        </DataGridToolbar>

        {/* Zone 3 — bulk actions (gated) plus the container/quota info.
            Unlike the Images reference (where Zone 3 carries only bulk actions and is
            omitted entirely without permissions), this bar also hosts the Swift-specific
            count + remaining-quota + limits info, which must always be visible. So the
            bar always renders; only the bulk controls are gated. Bulk controls
            sit on the left; the count + quota are pushed right via ml-auto so they
            stay right-aligned regardless of whether the bulk block renders. */}
        <DataGridToolbar>
          <Stack distribution="start" gap="2" alignment="center" className="text-sm">
            {hasAnyBulkAction ? (
              <Stack gap="2" alignment="center">
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected && !allSelected}
                  onChange={handleToggleSelectAll}
                />
                <PopupMenu className="flex items-center">
                  <PopupMenuToggle as="div">
                    <Button disabled={!hasSelection} size="small" icon="moreVert" label={t`Actions`} />
                  </PopupMenuToggle>
                  {hasSelection && (
                    <PopupMenuOptions>
                      <PopupMenuItem
                        disabled={!hasSelection}
                        label={i18n._(
                          plural(selectedCount, {
                            one: "Empty Container",
                            other: "Empty # Containers",
                          })
                        )}
                        onClick={() => setEmptyAllModalOpen(true)}
                      />
                    </PopupMenuOptions>
                  )}
                </PopupMenu>
              </Stack>
            ) : (
              <span />
            )}

            <div className="text-theme-light ml-auto flex items-center gap-1" data-testid="containers-info-block">
              {isFiltered ? (
                <Plural
                  value={filteredCount}
                  one={`${filteredCount} of ${totalCount} container`}
                  other={`${filteredCount} of ${totalCount} containers`}
                />
              ) : (
                <Plural value={totalCount} one={`${totalCount} container`} other={`${totalCount} containers`} />
              )}
              {quotaBytes > 0 && (
                <>
                  <span>,</span>
                  <span>
                    <Trans>Remaining Quota:</Trans>{" "}
                    <span className="text-theme-default font-semibold">{formatBytesBinary(remainingBytes)}</span>
                  </span>
                </>
              )}
              <ContainerLimitsTooltip serviceInfo={serviceInfo} accountInfo={accountInfo} />
            </div>
          </Stack>
        </DataGridToolbar>
      </Stack>

      <ContainerTableView
        containers={sortedContainers}
        createModalOpen={createModalOpen}
        setCreateModalOpen={setCreateModalOpen}
        maxContainerNameLength={serviceInfo?.swift?.max_container_name_length}
        existingContainers={containers}
        onCreateSuccess={handleCreateSuccess}
        onCreatePartialSuccess={handleCreatePartialSuccess}
        onCreateContainerError={handleCreateContainerError}
        onEmptySuccess={handleEmptySuccess}
        onEmptyError={handleEmptyError}
        onDeleteSuccess={handleDeleteSuccess}
        onDeleteError={handleDeleteError}
        onPropertiesSuccess={handlePropertiesSuccess}
        onPropertiesError={handlePropertiesError}
        onAclSuccess={handleAclSuccess}
        onAclError={handleAclError}
        onVersioningSuccess={handleVersioningSuccess}
        onVersioningError={handleVersioningError}
        onStaticWebsiteSuccess={handleStaticWebsiteSuccess}
        onStaticWebsiteError={handleStaticWebsiteError}
        selectedContainers={selectedContainers}
        setSelectedContainers={setSelectedContainers}
        permissions={permissions}
        hasAnyBulkAction={hasAnyBulkAction}
      />

      <EmptyContainersModal
        isOpen={emptyAllModalOpen}
        containers={selectedContainerSummaries}
        onClose={() => setEmptyAllModalOpen(false)}
        onComplete={handleEmptyAllComplete}
      />
    </div>
  )
}
