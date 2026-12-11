import { useEffect, useState } from "react"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { Button, DataGridToolbar, Status, Pagination, SearchInput, Stack } from "@cloudoperators/juno-ui-components"
import type { Secret } from "@/server/KeyManager/types/keyManager"
import { SortInput } from "@/client/components/ListToolbar/SortInput"
import { useKeyManagerPermissions } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/useKeyManagerPermissions"
import { SecretListContainer } from "./SecretListContainer"
import { CreateSecretModal } from "./CreateSecretModal"
import { DeleteSecretModal } from "./DeleteSecretModal"

const PAGE_SIZE = 30

const SORT_FIELDS = ["created", "name"] as const

interface SecretsListProps {
  projectId: string
  search: string
  sort: string
  page: number
  onSearchChange: (value: string) => void
  onSortChange: (value: string) => void
  onPageChange: (page: number) => void
  onShowDetail: (secret: Secret) => void
}

export function SecretsList({
  projectId,
  search,
  sort,
  page,
  onSearchChange,
  onSortChange,
  onPageChange,
  onShowDetail,
}: SecretsListProps) {
  const { t } = useLingui()
  const [showCreate, setShowCreate] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Secret | null>(null)
  // Local text state so typing doesn't navigate/refetch on every keystroke; we commit on submit/clear.
  const [searchText, setSearchText] = useState(search)

  // Keep the field in sync when the committed search changes elsewhere (e.g. browser back).
  useEffect(() => {
    setSearchText(search)
  }, [search])

  const sortLabels: Record<(typeof SORT_FIELDS)[number], string> = {
    created: t`Created`,
    name: t`Name`,
  }

  const { permissions, isLoading: permissionsLoading } = useKeyManagerPermissions(projectId, [
    "key-manager:secrets:list",
    "key-manager:secrets:create",
    "key-manager:secrets:delete",
  ])

  const [sortField, sortDir] = (sort || "created:desc").split(":") as [string, "asc" | "desc"]

  const utils = trpcReact.useUtils()
  const canList = permissions["key-manager:secrets:list"]
  const isSearching = Boolean(search)

  const { data, isLoading, isError, error, dataUpdatedAt, refetch, isFetching } =
    trpcReact.keyManager.listSecrets.useQuery(
      {
        project_id: projectId,
        offset: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        name: search || undefined,
        sort: sort || undefined,
      },
      { enabled: canList }
    )

  const secrets = data?.secrets ?? []
  const totalPages = data?.total ? Math.ceil(data.total / PAGE_SIZE) : 1

  // When the data shrinks past the current page (a delete or a refetch returning fewer items),
  // clamp to the last page so the user never lands on an out-of-range empty page.
  useEffect(() => {
    if (!isLoading && !isError && data && page > totalPages) onPageChange(totalPages)
  }, [isLoading, isError, data, page, totalPages, onPageChange])

  if (permissionsLoading) return null
  if (!canList) {
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You do not have the necessary permissions to view Secrets.`}
      />
    )
  }

  const totalSecrets = data?.total ?? 0
  const lastUpdated = dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : null

  return (
    <>
      <Stack direction="vertical" className="juno-pattern-datagrid-outer">
        <Stack direction="vertical" className="juno-pattern-datagrid-header">
          <Stack distribution="end" alignment="center" gap="2" className="pb-2">
            <SortInput
              sortBy={sortField}
              onSortByChange={(v) => onSortChange(`${typeof v === "string" ? v : "created"}:${sortDir}`)}
              sortDirection={sortDir}
              onSortDirectionChange={(dir) => onSortChange(`${sortField}:${dir}`)}
              options={SORT_FIELDS.map((f) => ({ value: f, label: sortLabels[f] }))}
              selectClassName="min-w-40"
              selectWidth="auto"
            />
            {permissions["key-manager:secrets:create"] && (
              <Button variant="primary" onClick={() => setShowCreate(true)}>
                {t`Create Secret`}
              </Button>
            )}
          </Stack>

          <DataGridToolbar>
            <Stack distribution="end" alignment="center">
              <SearchInput
                placeholder={t`Search by name`}
                value={searchText}
                onSearch={(v) => onSearchChange(typeof v === "string" ? v : "")}
                onClear={() => {
                  setSearchText("")
                  onSearchChange("")
                }}
                onInput={(e) => setSearchText((e.target as HTMLInputElement).value)}
              />
            </Stack>
          </DataGridToolbar>

          <DataGridToolbar>
            <Stack distribution="between" alignment="center" className="text-sm">
              <span>{t`Showing ${totalSecrets} secrets`}</span>
              <Stack gap="2" alignment="center">
                {lastUpdated && <span>{t`Last update: ${lastUpdated}`}</span>}
                <Button label={t`Update`} size="xs" onClick={() => void refetch()} disabled={isFetching} />
              </Stack>
            </Stack>
          </DataGridToolbar>
        </Stack>

        <SecretListContainer
          secrets={secrets}
          isLoading={isLoading}
          isError={isError}
          error={error}
          canDeleteSecret={permissions["key-manager:secrets:delete"]}
          isFiltered={isSearching}
          onShowDetails={onShowDetail}
          onDelete={setDeleteTarget}
        />
      </Stack>

      {totalPages > 1 && (
        <Stack distribution="center" className="py-4">
          <Pagination
            variant="input"
            currentPage={page}
            pages={totalPages}
            onPressPrevious={() => onPageChange(Math.max(page - 1, 1))}
            onPressNext={() => onPageChange(Math.min(page + 1, totalPages))}
            onSelectChange={(selectedPage: number) => onPageChange(selectedPage)}
            onInputChange={() => {}}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") {
                const val = parseInt((e.target as HTMLInputElement).value, 10)
                if (!isNaN(val) && val >= 1 && val <= totalPages) onPageChange(val)
              }
            }}
          />
        </Stack>
      )}

      {showCreate && (
        <CreateSecretModal
          projectId={projectId}
          onClose={() => setShowCreate(false)}
          onSuccess={() => utils.keyManager.listSecrets.invalidate()}
        />
      )}
      {deleteTarget && (
        <DeleteSecretModal
          projectId={projectId}
          secret={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            // Deleting the only row on a page past the first would strand the user on an empty page.
            if (secrets.length === 1 && page > 1) onPageChange(page - 1)
            setDeleteTarget(null)
          }}
        />
      )}
    </>
  )
}
