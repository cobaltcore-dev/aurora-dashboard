import { Link } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useVolumePermissions } from "@/client/hooks/useVolumePermissions"
import { NameIdCell, NAME_ID_LINK_CLASS } from "@/client/components/NameIdCell"

interface AttachedVolumeCellProps {
  volumeId: string
  projectId: string
}

/**
 * Name / ID cell for a volume attached to an instance. Nova only returns the volume id, so the
 * name is resolved via Cinder when the user may read volumes. Resolved → the name links to the
 * volume detail; otherwise "- -" with the copyable id (still loading, no access, or no Cinder).
 */
export function AttachedVolumeCell({ volumeId, projectId }: AttachedVolumeCellProps) {
  const permissions = useVolumePermissions(projectId)
  const { data, status } = trpcReact.volume.getVolumeById.useQuery(
    { project_id: projectId, volumeId },
    { enabled: permissions.canReadVolumes, retry: false, refetchOnReconnect: false }
  )

  if (status !== "success" || !data) return <NameIdCell name={undefined} id={volumeId} />

  return (
    <NameIdCell
      name={data.name}
      id={volumeId}
      renderLink={(text) => (
        <Link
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
