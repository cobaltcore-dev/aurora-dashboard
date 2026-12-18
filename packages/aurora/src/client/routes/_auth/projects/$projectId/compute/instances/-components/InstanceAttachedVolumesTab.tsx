import { useLingui } from "@lingui/react/macro"
import { DataGrid, DataGridCell, DataGridHeadCell, DataGridRow, Status } from "@cloudoperators/juno-ui-components"
import type { Server } from "@/server/Compute/types/server"
import { EMPTY_VALUE } from "../-utils/instanceDisplay"
import { AttachedVolumeCell } from "./AttachedVolumeCell"

export function InstanceAttachedVolumesTab({ instance, projectId }: { instance: Server; projectId: string }) {
  const { t } = useLingui()
  const volumes = instance["os-extended-volumes:volumes_attached"] ?? []

  return (
    <DataGrid columns={2} cellVerticalAlignment="top" data-testid="instance-attached-volumes">
      <DataGridRow>
        <DataGridHeadCell>{t`Name / ID`}</DataGridHeadCell>
        <DataGridHeadCell>{t`Delete on Termination`}</DataGridHeadCell>
      </DataGridRow>
      {volumes.length > 0 ? (
        volumes.map((volume) => (
          <DataGridRow key={volume.id}>
            <DataGridCell>
              <AttachedVolumeCell volumeId={volume.id} projectId={projectId} />
            </DataGridCell>
            <DataGridCell>
              {volume.delete_on_termination == null ? EMPTY_VALUE : volume.delete_on_termination ? t`Yes` : t`No`}
            </DataGridCell>
          </DataGridRow>
        ))
      ) : (
        <DataGridRow>
          <DataGridCell colSpan={2}>
            <Status status="empty" title={t`No Attached Volumes`} body={t`This instance has no volumes attached.`} />
          </DataGridCell>
        </DataGridRow>
      )}
    </DataGrid>
  )
}
