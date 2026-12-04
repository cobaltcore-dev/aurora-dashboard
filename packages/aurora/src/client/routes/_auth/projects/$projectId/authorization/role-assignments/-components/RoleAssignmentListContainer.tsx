import { useEffect, useRef, useState } from "react"
import { keepPreviousData, useQueryErrorResetBoundary } from "@tanstack/react-query"
import { ErrorBoundary } from "react-error-boundary"
import { TRPCClientError } from "@trpc/client"
import { useLingui } from "@lingui/react/macro"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import {
  Button,
  ComboBox,
  ComboBoxOption,
  DataGridToolbar,
  InputGroup,
  Message,
  SearchInput,
  Select,
  SelectOption,
  Stack,
  Status,
  TabBar,
  TabBarItem,
} from "@cloudoperators/juno-ui-components"
import type { AssignmentListIssue, RoleAssignmentListResult } from "@/server/RoleAssignments/types/roleAssignments"
import { formatRelativeTime } from "@/client/utils/formatRelativeTime"
import { SelectedFilters } from "@/client/components/ListToolbar/SelectedFilters"
import type { RoleAssignmentSearch } from "../-roleAssignmentSearch"
import { RoleAssignmentTable } from "./RoleAssignmentTable"
import { useRoleAssignmentPermissions } from "./useRoleAssignmentPermissions"

type Props = {
  projectId: string
  search: RoleAssignmentSearch
  onSearchChange: (search: RoleAssignmentSearch) => void
  onShowDetails?: (principalType: "user" | "group", principalId: string) => void
}

const emptyResult: RoleAssignmentListResult = {
  rows: [],
  roleOptions: [],
  complete: false,
  loadedCount: 0,
  filteredCount: 0,
  page: 1,
  pageCount: 1,
  issues: [],
}

function RoleAssignmentRequestError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useLingui()
  const forbidden = error instanceof TRPCClientError && error.data?.code === "FORBIDDEN"
  const expired = error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED"
  const status =
    error instanceof TRPCClientError
      ? /^Identity read request failed \(HTTP (\d{3})\)\.$/.exec(error.message)?.[1]
      : undefined
  return (
    <Status
      status="error"
      code={status}
      role="alert"
      aria-live="assertive"
      title={expired ? t`Session Expired` : forbidden ? t`Access Denied` : t`Failed to Load Role Assignments`}
      body={
        forbidden
          ? t`You do not have the required permissions to access this resource.`
          : t`The request could not be completed. Try again.`
      }
      action={<Button label={t`Try Again`} onClick={onRetry} />}
    />
  )
}

export function RoleAssignmentListContainer(props: Props) {
  const { t } = useLingui()
  // Warm the advisory capabilities without overriding an actual Keystone read outcome.
  useRoleAssignmentPermissions(props.projectId)
  const { reset } = useQueryErrorResetBoundary()
  return (
    <Stack direction="vertical" gap="4">
      <TabBar
        appearance="tabs"
        ariaLabel={t`Project Role Assignment Lists`}
        activeItem={props.search.tab}
        onActiveItemChange={(tab) => {
          if (typeof tab === "string" && (tab === "users" || tab === "groups" || tab === "roles"))
            props.onSearchChange({ tab, search: "", roleIds: [], page: 1 })
        }}
      >
        <TabBarItem label={t`Users`} value="users" />
        <TabBarItem label={t`Groups`} value="groups" />
        <TabBarItem label={t`Roles`} value="roles" />
      </TabBar>
      <ErrorBoundary
        onReset={reset}
        resetKeys={[props.projectId, props.search]}
        fallbackRender={({ error, resetErrorBoundary }) => (
          <RoleAssignmentRequestError error={error} onRetry={resetErrorBoundary} />
        )}
      >
        <RoleAssignmentListContent key={`${props.projectId}:${props.search.tab}`} {...props} />
      </ErrorBoundary>
    </Stack>
  )
}

function RoleAssignmentListContent({ projectId, search, onSearchChange, onShowDetails }: Props) {
  const { t } = useLingui()
  const roleIds = search.tab === "roles" ? [] : search.roleIds
  const query = trpcReact.roleAssignments.list.useQuery(
    {
      project_id: projectId,
      dataset: search.tab,
      search: search.search.trim(),
      roleIds,
      page: search.page,
    },
    {
      retry: false,
      staleTime: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      throwOnError: false,
      placeholderData: keepPreviousData,
    }
  )
  const data = query.data
  const [localSearch, setLocalSearch] = useState(search.search)
  const [lastSuccessfulUpdatedAt, setLastSuccessfulUpdatedAt] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const submittedSearch = useRef<string | undefined>(undefined)
  const latestSearch = useRef(search)
  useEffect(() => {
    latestSearch.current = search
  }, [search])
  useEffect(() => {
    if (submittedSearch.current === search.search) {
      submittedSearch.current = undefined
      return
    }
    submittedSearch.current = undefined
    clearTimeout(timer.current)
    setLocalSearch(search.search)
  }, [search.search])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (data && !query.isPlaceholderData && !query.isError && search.page !== data.page)
      onSearchChange({ ...search, page: data.page })
  }, [data, query.isPlaceholderData, query.isError, search, onSearchChange])
  useEffect(() => {
    if (query.dataUpdatedAt > 0 && !query.isPlaceholderData) setLastSuccessfulUpdatedAt(query.dataUpdatedAt)
  }, [query.dataUpdatedAt, query.isPlaceholderData])
  const updateSearch = (value: string) => {
    clearTimeout(timer.current)
    submittedSearch.current = value
    onSearchChange({ ...latestSearch.current, search: value, page: 1 })
  }
  const clearFilters = () => {
    clearTimeout(timer.current)
    submittedSearch.current = ""
    setLocalSearch("")
    onSearchChange({ ...search, search: "", roleIds: [], page: 1 })
  }
  const filters = [
    {
      displayName: t`Role`,
      filterName: "role",
      values: (data?.roleOptions ?? []).map((role) => role.id),
      valueLabels: Object.fromEntries((data?.roleOptions ?? []).map((role) => [role.id, role.name || role.id])),
    },
  ]
  const count = data?.filteredCount ?? 0
  const total = data?.loadedCount ?? 0
  const hasFilters = Boolean(search.search.trim() || roleIds.length)
  const updatedAt = query.dataUpdatedAt || lastSuccessfulUpdatedAt
  const lastUpdated = updatedAt ? formatRelativeTime(updatedAt, i18n.locale) : undefined
  // A revoked/expired read must not keep displaying cached data as authorized content.
  const accessLost =
    query.error instanceof TRPCClientError &&
    ["FORBIDDEN", "UNAUTHORIZED", "NOT_FOUND", "PRECONDITION_FAILED"].includes(query.error.data?.code ?? "")
  const requestFailed = query.isError && (!data || accessLost)
  const isLoading = !requestFailed && (!data || query.isPlaceholderData)
  const requestError = requestFailed ? (
    <RoleAssignmentRequestError
      error={query.error}
      onRetry={() => {
        void query.refetch()
      }}
    />
  ) : undefined
  return (
    <Stack direction="vertical" gap="4">
      {query.isError && data && !accessLost && (
        <Message
          variant="error"
          role="alert"
          aria-live="assertive"
        >{t`Refreshing failed. The displayed records are from the previous successful request.`}</Message>
      )}
      {data &&
        !requestFailed &&
        !query.isPlaceholderData &&
        data.issues.map((issue) => <CollectionIssue key={issue} issue={issue} />)}
      {/* Aurora owns this composition: do not use Juno-internal pattern classes (GEN-2/GEN-3). */}
      <Stack direction="vertical" gap="0">
        <Stack direction="vertical" gap="0">
          <DataGridToolbar>
            <Stack direction="vertical" gap="2">
              <Stack distribution={search.tab === "roles" ? "end" : "between"} alignment="center" gap="4" wrap>
                {search.tab !== "roles" && (
                  <InputGroup>
                    <Select width="auto" className="min-w-44" label={t`Filter By`} value="role">
                      <SelectOption value="role" label={t`Role`} />
                    </Select>
                    <ComboBox
                      width="auto"
                      wrapperClassName="min-w-48"
                      loading={!data && !query.isError}
                      label={t`Role`}
                      value=""
                      onChange={(value) => {
                        if (value && !search.roleIds.includes(value))
                          onSearchChange({ ...search, roleIds: [...search.roleIds, value], page: 1 })
                      }}
                    >
                      {(data?.roleOptions ?? []).map((role) => (
                        <ComboBoxOption key={role.id} value={role.id} label={role.name || role.id} />
                      ))}
                    </ComboBox>
                  </InputGroup>
                )}
                <SearchInput
                  id="assignment-search"
                  name="assignment-search"
                  value={localSearch}
                  maxLength={200}
                  aria-label={t`Search`}
                  onChange={(event) => {
                    const value = event.target.value
                    setLocalSearch(value)
                    clearTimeout(timer.current)
                    timer.current = setTimeout(() => updateSearch(value), 500)
                  }}
                  onSearch={updateSearch}
                  onClear={() => {
                    setLocalSearch("")
                    updateSearch("")
                  }}
                />
              </Stack>
              {roleIds.length > 0 && (
                <SelectedFilters
                  filters={filters}
                  selectedFilters={roleIds.map((value) => ({ name: "role", value }))}
                  onDelete={(filter) =>
                    onSearchChange({
                      ...search,
                      roleIds: search.roleIds.filter((id) => id !== filter.value),
                      page: 1,
                    })
                  }
                  onClear={() => onSearchChange({ ...search, roleIds: [], page: 1 })}
                />
              )}
            </Stack>
          </DataGridToolbar>
          {data && !query.isError && (
            <DataGridToolbar>
              <Stack distribution="between" alignment="center" gap="2" className="text-theme-light text-sm">
                {!query.isPlaceholderData && (
                  <span>
                    {!data.complete
                      ? t`${count} Matching Items Loaded; Total Unknown`
                      : hasFilters
                        ? t`Showing ${count} of ${total} Items`
                        : t`${count} Items`}
                  </span>
                )}
                {!query.isError && lastUpdated && <span>{t`Last Updated ${lastUpdated}`}</span>}
              </Stack>
            </DataGridToolbar>
          )}
        </Stack>
        <RoleAssignmentTable
          projectId={projectId}
          data={data ?? emptyResult}
          dataset={search.tab}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
          isFetching={query.isFetching}
          isLoading={isLoading}
          requestError={requestError}
          currentPage={query.isPlaceholderData ? search.page : data?.page}
          onPageChange={(page) => onSearchChange({ ...search, page })}
          onShowDetails={onShowDetails}
        />
      </Stack>
    </Stack>
  )
}

function CollectionIssue({ issue }: { issue: AssignmentListIssue }) {
  const { t } = useLingui()
  const messages: Record<AssignmentListIssue, string> = {
    "collection-incomplete": t`The collection is incomplete or its completeness is unknown. Search and filters apply only to the loaded records. Counts are not complete totals.`,
    "direct-forbidden": t`Keystone denied the direct-assignment read. Available effective assignments remain visible.`,
    "effective-forbidden": t`Keystone denied the effective-assignment read. Available direct assignments remain visible.`,
  }
  return <Message variant="warning">{messages[issue]}</Message>
}
