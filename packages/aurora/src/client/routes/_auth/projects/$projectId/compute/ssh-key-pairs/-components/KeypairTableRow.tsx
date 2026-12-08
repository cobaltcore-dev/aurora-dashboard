import { useNavigate } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import {
  DataGridCell,
  DataGridRow,
  PopupMenu,
  PopupMenuOptions,
  PopupMenuItem,
} from "@cloudoperators/juno-ui-components"
import type { Keypair } from "@/server/Compute/types/keypair"
import ClipboardText from "@/client/components/ClipboardText"
import { useProjectId } from "@/client/hooks"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"

interface KeypairTableRowProps {
  keypair: Keypair
}

export const KeypairTableRow = ({ keypair }: KeypairTableRowProps) => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const projectId = useProjectId()

  const navigateToDetailsPage = () =>
    navigate({
      to: "/projects/$projectId/compute/ssh-key-pairs/$keypairName",
      params: { projectId, keypairName: keypair.name },
    })

  return (
    <DataGridRow data-testid={`keypair-row-${keypair.name}`} onClick={navigateToDetailsPage}>
      <DataGridCell>{keypair.name}</DataGridCell>
      <DataGridCell>
        {keypair.fingerprint ? (
          <ClipboardText text={keypair.fingerprint} onClick={(e) => e.stopPropagation()} />
        ) : (
          EMPTY_VALUE
        )}
      </DataGridCell>
      <DataGridCell>{keypair.type ?? EMPTY_VALUE}</DataGridCell>
      <DataGridCell onClick={(e) => e.stopPropagation()} className="items-end pr-0">
        <PopupMenu>
          <PopupMenuOptions>
            <PopupMenuItem label={t`Show Details`} onClick={navigateToDetailsPage} />
          </PopupMenuOptions>
        </PopupMenu>
      </DataGridCell>
    </DataGridRow>
  )
}
