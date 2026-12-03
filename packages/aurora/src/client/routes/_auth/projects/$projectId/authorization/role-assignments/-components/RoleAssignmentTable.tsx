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
  data: RoleAssignmentListResult
  dataset: "users" | "groups" | "roles"
  hasFilters: boolean
  isFetching: boolean
  onClearFilters: () => void
  onPageChange: (page: number) => void
  onShowDetails?: (principalType: "user" | "group", principalId: string) => void
}

export function RoleAssignmentTable({
  data,
  dataset,
  hasFilters,
  isFetching,
  onClearFilters,
  onPageChange,
  onShowDetails,
}: Props) {
  const { t } = useLingui()
  const combinedIdentity = dataset === "groups"
  // Details open through rows only; the action column/menu is intentionally omitted.
  const showDetails = dataset !== "roles" && Boolean(onShowDetails)
  const columns = dataset === "users" ? 3 : 2
  return (
    <>
      <DataGrid
        columns={columns}
        cellVerticalAlignment="center"
        minContentColumns={dataset === "roles" ? [] : dataset === "users" ? [2] : [1]}
      >
        <DataGridRow>
          <DataGridHeadCell>{combinedIdentity ? t`Name / ID` : t`Name`}</DataGridHeadCell>
          {!combinedIdentity && <DataGridHeadCell>{t`ID`}</DataGridHeadCell>}
          {dataset !== "roles" && <DataGridHeadCell>{t`Role Count`}</DataGridHeadCell>}
        </DataGridRow>
        {data.rows.length === 0 && (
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
        {data.rows.map((row) => (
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
            currentPage={data.page}
            totalPages={data.pageCount}
            progress={isFetching}
            isFirstPage={data.page === 1}
            isLastPage={data.page === data.pageCount}
            onPressPrevious={() => onPageChange(data.page - 1)}
            onPressNext={() => onPageChange(data.page + 1)}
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
