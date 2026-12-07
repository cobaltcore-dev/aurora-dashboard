import { useLingui } from "@lingui/react/macro"
import { DataGrid, DataGridHeadCell, DataGridRow, DataGridCell, Status } from "@cloudoperators/juno-ui-components"
import type { Keypair } from "@/server/Compute/types/keypair"
import { KeypairTableRow } from "./KeypairTableRow"

interface KeypairListContainerProps {
  keypairs: Keypair[]
}

export const KeypairListContainer = ({ keypairs }: KeypairListContainerProps) => {
  const { t } = useLingui()

  const TABLE_COLUMNS = [
    t`Name`,
    t`Fingerprint`,
    t`Type`,
    "", // empty column for item-actions from popup menu
  ] as const

  return (
    <DataGrid columns={4} minContentColumns={[3]} className="keypairs" data-testid="keypairs-table">
      <DataGridRow>
        {TABLE_COLUMNS.map((col) => (
          <DataGridHeadCell key={col}>{col}</DataGridHeadCell>
        ))}
      </DataGridRow>

      {keypairs.length > 0 ? (
        keypairs.map((keypair) => <KeypairTableRow key={keypair.name} keypair={keypair} />)
      ) : (
        <DataGridRow>
          <DataGridCell colSpan={TABLE_COLUMNS.length}>
            <Status
              status="empty"
              title={t`No SSH Key Pairs Found`}
              body={t`There are no SSH key pairs available for this project. SSH key pairs allow you to securely access instances using SSH.`}
            />
          </DataGridCell>
        </DataGridRow>
      )}
    </DataGrid>
  )
}
