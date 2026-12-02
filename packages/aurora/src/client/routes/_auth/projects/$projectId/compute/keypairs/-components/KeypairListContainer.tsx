import {
  DataGrid,
  DataGridHeadCell,
  DataGridRow,
  DataGridCell,
  PopupMenu,
  PopupMenuOptions,
  PopupMenuItem,
  Status,
} from "@cloudoperators/juno-ui-components"
import { Trans, useLingui } from "@lingui/react/macro"
import { useNavigate } from "@tanstack/react-router"
import type { Keypair } from "@/server/Compute/types/keypair"
import ClipboardText from "@/client/components/ClipboardText"
import { useProjectId } from "@/client/hooks"

interface KeypairListContainerProps {
  keypairs: Keypair[]
}

export const KeypairListContainer = ({ keypairs }: KeypairListContainerProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const goToDetail = (keypairName: string) =>
    navigate({
      to: "/projects/$projectId/compute/keypairs/$keypairName",
      params: { projectId, keypairName },
    })
  // ssh keys instead of keypairs
  //
  return (
    <DataGrid columns={4} minContentColumns={[3]} className="keypairs" data-testid="keypairs-table">
      <DataGridRow>
        <DataGridHeadCell>
          <Trans>Name</Trans>
        </DataGridHeadCell>
        <DataGridHeadCell>
          <Trans>Fingerprint</Trans>
        </DataGridHeadCell>
        <DataGridHeadCell>
          <Trans>Type</Trans>
        </DataGridHeadCell>
        <DataGridHeadCell></DataGridHeadCell>
      </DataGridRow>

      {keypairs.length > 0 ? (
        keypairs.map((keypair) => (
          <DataGridRow
            key={keypair.name}
            data-testid={`keypair-row-${keypair.name}`}
            onClick={() => goToDetail(keypair.name)}
          >
            <DataGridCell>{keypair.name}</DataGridCell>
            <DataGridCell>
              {keypair.fingerprint ? (
                <ClipboardText text={keypair.fingerprint} onClick={(e) => e.stopPropagation()} />
              ) : (
                "- -"
              )}
            </DataGridCell>
            <DataGridCell>{keypair.type ?? "- -"}</DataGridCell>
            <DataGridCell onClick={(e) => e.stopPropagation()}>
              <PopupMenu>
                <PopupMenuOptions>
                  <PopupMenuItem label={t`Show Details`} onClick={() => goToDetail(keypair.name)} />
                </PopupMenuOptions>
              </PopupMenu>
            </DataGridCell>
          </DataGridRow>
        ))
      ) : (
        <DataGridRow>
          <DataGridCell colSpan={4}>
            <Status status="empty" title={t`You have no keypairs`} />
          </DataGridCell>
        </DataGridRow>
      )}
    </DataGrid>
  )
}
