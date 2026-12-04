import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import {
  Button,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Pagination,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type { RoleAssignmentListResult } from "@/server/RoleAssignments/types/roleAssignments"

type Props = {
  projectId: string
  data: RoleAssignmentListResult
  dataset: "users" | "groups" | "roles"
  hasFilters: boolean
  isFetching: boolean
  isLoading?: boolean
  requestError?: ReactNode
  currentPage?: number
  onClearFilters: () => void
  onPageChange: (page: number) => void
  onShowDetails?: (principalType: "user" | "group", principalId: string) => void
}

export function RoleAssignmentTable({
  projectId,
  data,
  dataset,
  hasFilters,
  isFetching,
  isLoading = false,
  requestError,
  currentPage,
  onClearFilters,
  onPageChange,
  onShowDetails,
}: Props) {
  const { t } = useLingui()
  const combinedIdentity = dataset === "groups"
  // Details open through rows only; the action column/menu is intentionally omitted.
  const showDetails = dataset !== "roles" && Boolean(onShowDetails)
  const columns = dataset === "users" ? 3 : 2
  const page = currentPage ?? data.page
  // Juno suppresses HTTP codes inside a DataGrid; request failures replace only the grid.
  if (requestError) return <>{requestError}</>
  return (
    <>
      <DataGrid
        columns={columns}
        aria-busy={isFetching}
        cellVerticalAlignment="center"
        minContentColumns={dataset === "roles" ? [] : dataset === "users" ? [2] : [1]}
      >
        <DataGridRow>
          <DataGridHeadCell>{combinedIdentity ? t`Name / ID` : t`Name`}</DataGridHeadCell>
          {!combinedIdentity && <DataGridHeadCell>{t`ID`}</DataGridHeadCell>}
          {dataset !== "roles" && <DataGridHeadCell textContain="no-wrap">{t`Role Count`}</DataGridHeadCell>}
        </DataGridRow>
        {isLoading && (
          <DataGridRow>
            <DataGridCell colSpan={columns}>
              <Status status="progress" role="status" title={t`Loading Role Assignments`} />
            </DataGridCell>
          </DataGridRow>
        )}
        {!isLoading && data.rows.length === 0 && (
          <DataGridRow>
            <DataGridCell colSpan={columns}>
              <Status
                status={!data.complete ? "error" : hasFilters ? "no-matches" : "empty"}
                role={!data.complete ? "alert" : "status"}
                aria-live={!data.complete ? "assertive" : "polite"}
                title={
                  !data.complete ? t`No Records Loaded` : hasFilters ? t`No Matching Records` : t`No Records Found`
                }
                body={
                  !data.complete
                    ? t`The collection is incomplete. This does not establish that no assignments exist.`
                    : hasFilters
                      ? t`Clear search and filters to see available records.`
                      : t`There are no records in this collection.`
                }
                action={hasFilters ? <Button size="xs" label={t`Clear All`} onClick={onClearFilters} /> : undefined}
              />
            </DataGridCell>
          </DataGridRow>
        )}
        {!isLoading &&
          data.rows.map((row) => (
            <DataGridRow
              key={row.id}
              onClick={showDetails ? () => onShowDetails?.(dataset === "groups" ? "group" : "user", row.id) : undefined}
              tabIndex={showDetails ? 0 : undefined}
              onKeyDown={
                showDetails
                  ? (event) => {
                      if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                        event.preventDefault()
                        onShowDetails?.(dataset === "groups" ? "group" : "user", row.id)
                      }
                    }
                  : undefined
              }
            >
              <DataGridCell textContain="break-word">
                {combinedIdentity ? (
                  <Stack direction="vertical" gap="1">
                    <span>{row.name || row.id}</span>
                    {row.name && row.name !== row.id && <span className="text-theme-light text-sm">{row.id}</span>}
                  </Stack>
                ) : dataset === "roles" ? (
                  <Link
                    to="/projects/$projectId/authorization/role-assignments/roles/$roleId"
                    params={{ projectId, roleId: row.id }}
                    search={{ tab: "roles", search: "", roleIds: [], page: 1 }}
                    className="text-inherit no-underline hover:underline"
                  >
                    {row.name && row.name !== row.id ? row.name : row.id}
                  </Link>
                ) : (
                  <span>{row.name && row.name !== row.id ? row.name : "- -"}</span>
                )}
              </DataGridCell>
              {!combinedIdentity && <DataGridCell textContain="break-word">{row.id}</DataGridCell>}
              {dataset !== "roles" && <DataGridCell>{row.roles.length}</DataGridCell>}
            </DataGridRow>
          ))}
      </DataGrid>
      {data.pageCount > 1 && (
        <Stack distribution="end" className="pt-4">
          <Pagination
            variant={!data.complete ? "default" : data.pageCount <= 8 ? "select" : "input"}
            currentPage={page}
            totalPages={data.pageCount}
            progress={isFetching}
            isFirstPage={page === 1}
            isLastPage={page === data.pageCount}
            onPressPrevious={() => onPageChange(page - 1)}
            onPressNext={() => onPageChange(page + 1)}
            onSelectChange={onPageChange}
            onKeyPress={(page) => {
              if (typeof page === "number" && page > 0) onPageChange(page)
            }}
            onBlur={(page) => {
              if (typeof page === "number" && page > 0) onPageChange(page)
            }}
          />
        </Stack>
      )}
    </>
  )
}
