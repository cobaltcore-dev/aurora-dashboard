import { Link } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { Spinner } from "@cloudoperators/juno-ui-components"
import { NameIdCell, NAME_ID_LINK_CLASS } from "@/client/components/NameIdCell"

interface AttachedVolumeCellProps {
  volumeId: string
  projectId: string
}

/**
 * Name / ID cell for a volume attached to an instance. Nova only returns the volume id, so the Compute BFF resolves
 * the name via Cinder (scope-local, not through the Volume BFF). Resolved → the name links to the volume detail;
 * otherwise "- -" with the copyable id (no access, deleted, or no block storage).
 */
export function AttachedVolumeCell({ volumeId, projectId }: AttachedVolumeCellProps) {
  const { t } = useLingui()
  const { data, status } = trpcReact.compute.getAttachedVolume.useQuery(
    { project_id: projectId, volume_id: volumeId },
    { retry: false, refetchOnReconnect: false }
  )

  if (status === "pending") return <Spinner variant="primary" size="small" aria-label={t`Loading Volume Name…`} />
  if (status !== "success") return <NameIdCell name={undefined} id={volumeId} />

  return (
    <NameIdCell
      name={data.name}
      id={volumeId}
      renderLink={(text) => (
        <Link
          state={{ crosslink: true }}
          to="/projects/$projectId/volumes/$volumeId"
          params={{ projectId, volumeId }}
          className={NAME_ID_LINK_CLASS}
        >
          {text}
        </Link>
      )}
    />
  )
}
