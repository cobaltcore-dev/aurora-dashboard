import { useLingui } from "@lingui/react/macro"
import { ContentHeading, Stack } from "@cloudoperators/juno-ui-components"
import type { ShareSnapshot } from "@/server/SharedFileSystem/types/snapshot"
import ClipboardText from "@/client/components/ClipboardText"
import { StatusLabel } from "@/client/components/StatusLabel"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import {
  SharedFileSystemIdLink,
  type SnapshotPagePath,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemIdLink"
import { getShareProtocolLabel } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"

interface ShareSnapshotDetailsViewProps {
  snapshot: ShareSnapshot
  projectId: string
  /** The page the snapshot is shown on: its Source Share opens under it, continuing the trail */
  openedFrom?: Omit<SnapshotPagePath, "snapshotId">
}

export function ShareSnapshotDetailsView({ snapshot, projectId, openedFrom }: ShareSnapshotDetailsViewProps) {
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
          viaSnapshot={openedFrom && { ...openedFrom, snapshotId: snapshot.id }}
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
