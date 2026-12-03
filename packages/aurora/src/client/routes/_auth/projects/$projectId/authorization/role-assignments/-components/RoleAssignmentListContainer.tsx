import { Suspense, useEffect, useRef, useState } from "react"
import { useQueryErrorResetBoundary } from "@tanstack/react-query"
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
import type { AssignmentListIssue } from "@/server/RoleAssignments/types/roleAssignments"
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
        fallbackRender={({ error, resetErrorBoundary }) => {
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
              action={<Button label={t`Try Again`} onClick={resetErrorBoundary} />}
            />
          )
        }}
      >
        <Suspense fallback={<Status status="progress" role="status" title={t`Loading Role Assignments`} />}>
          <RoleAssignmentListContent key={props.search.tab} {...props} />
        </Suspense>
      </ErrorBoundary>
    </Stack>
  )
}

function RoleAssignmentListContent({ projectId, search, onSearchChange, onShowDetails }: Props) {
  const { t } = useLingui()
  const roleIds = search.tab === "roles" ? [] : search.roleIds
  const [data, query] = trpcReact.roleAssignments.list.useSuspenseQuery(
    {
      project_id: projectId,
      dataset: search.tab,
      search: search.search,
      roleIds,
      page: search.page,
    },
    { retry: false, staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false }
  )
  const [localSearch, setLocalSearch] = useState(search.search)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    clearTimeout(timer.current)
    setLocalSearch(search.search)
  }, [search.search])
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (search.page !== data.page) onSearchChange({ ...search, page: data.page })
  }, [data.page, search, onSearchChange])
  const updateSearch = (value: string) => {
    clearTimeout(timer.current)
    onSearchChange({ ...search, search: value, page: 1 })
  }
  const clearFilters = () => {
    clearTimeout(timer.current)
    setLocalSearch("")
    onSearchChange({ ...search, search: "", roleIds: [], page: 1 })
  }
  const filters = [
    {
      displayName: t`Role`,
      filterName: "role",
      values: data.roleOptions.map((role) => role.id),
      valueLabels: Object.fromEntries(data.roleOptions.map((role) => [role.id, role.name || role.id])),
    },
  ]
  const count = data.filteredCount
  const total = data.loadedCount
  const hasFilters = Boolean(search.search || roleIds.length)
  const lastUpdated = query.dataUpdatedAt ? formatRelativeTime(query.dataUpdatedAt, i18n.locale) : undefined
  // A revoked/expired read must not keep displaying cached data as authorized content.
  if (
    query.error instanceof TRPCClientError &&
    (query.error.data?.code === "FORBIDDEN" || query.error.data?.code === "UNAUTHORIZED")
  ) {
    throw query.error
  }
  return (
    <Stack direction="vertical" gap="4">
      {query.isError && (
        <Message
          variant="error"
          role="alert"
          aria-live="assertive"
        >{t`Refreshing failed. The displayed records are from the previous successful request.`}</Message>
      )}
      {data.issues.map((issue) => (
        <CollectionIssue key={issue} issue={issue} />
      ))}
      {/* Aurora owns this composition: do not use Juno-internal pattern classes (GEN-2/GEN-3). */}
      <Stack direction="vertical" gap="0">
        <Stack direction="vertical" gap="0">
          <DataGridToolbar>
            <Stack direction="vertical" gap="2">
              <Stack distribution={search.tab === "roles" ? "end" : "between"} alignment="center" gap="4" wrap>
                {search.tab !== "roles" && (
                  <InputGroup>
                    <Select width="auto" label={t`Filter By`} value="role">
                      <SelectOption value="role" label={t`Role`} />
                    </Select>
                    <ComboBox
                      width="auto"
                      label={t`Role`}
                      value=""
                      onChange={(value) => {
                        if (value && !search.roleIds.includes(value))
                          onSearchChange({ ...search, roleIds: [...search.roleIds, value], page: 1 })
                      }}
                    >
                      {data.roleOptions.map((role) => (
                        <ComboBoxOption key={role.id} value={role.id} label={role.name || role.id} />
                      ))}
                    </ComboBox>
                  </InputGroup>
                )}
                <SearchInput
                  id="assignment-search"
                  name="assignment-search"
                  value={localSearch}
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
          <DataGridToolbar>
            <Stack distribution="between" alignment="center" gap="2" className="text-theme-light text-sm">
              {!query.isError && (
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
        </Stack>
        <RoleAssignmentTable
          data={data}
          dataset={search.tab}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
          isFetching={query.isFetching}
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
