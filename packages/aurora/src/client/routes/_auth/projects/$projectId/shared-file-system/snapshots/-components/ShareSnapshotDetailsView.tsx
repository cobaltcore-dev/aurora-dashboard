import { useLingui } from "@lingui/react/macro"
import { ContentHeading, Stack } from "@cloudoperators/juno-ui-components"
import type { ShareSnapshot } from "@/server/SharedFileSystem/types/snapshot"
import ClipboardText from "@/client/components/ClipboardText"
import { StatusLabel } from "@/client/components/StatusLabel"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { SharedFileSystemIdLink } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemIdLink"
import { getShareProtocolLabel } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"

interface ShareSnapshotDetailsViewProps {
  snapshot: ShareSnapshot
  projectId: string
  /** The share whose page the snapshot is shown on: when it is the Source Share, that field is plain text, not a link */
  currentShareId?: string
}

export function ShareSnapshotDetailsView({ snapshot, projectId, currentShareId }: ShareSnapshotDetailsViewProps) {
  const { t } = useLingui()

  const items: DetailListItem[] = [
    { label: t`ID`, value: <ClipboardText text={snapshot.id} /> },
    { label: t`Name`, value: snapshot.name },
    { label: t`Status`, value: <StatusLabel value={snapshot.status} /> },
    { label: t`Size (GiB)`, value: snapshot.size },
    { label: t`Protocol`, value: getShareProtocolLabel(snapshot.share_proto) },
    { label: t`Description`, value: snapshot.description },
    { label: t`Created`, value: parseManilaTimestamp(snapshot.created_at)?.toLocaleString() },
    {
      label: t`Source Share`,
      value: snapshot.share_id ? (
        <SharedFileSystemIdLink
          target="share"
          id={snapshot.share_id}
          projectId={projectId}
          isCurrentPage={snapshot.share_id === currentShareId}
        />
      ) : undefined,
    },
    // Admin-only field: shown when available, hidden (- -) otherwise
    { label: t`Provider Location`, value: snapshot.provider_location },
  ]

  return (
    <Stack direction="vertical" gap="2" className="mt-6">
      <ContentHeading>{t`General Snapshot Data`}</ContentHeading>
      <SharedFileSystemDescriptionList items={items} />
    </Stack>
  )
}
