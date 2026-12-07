import { useNavigate } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import { ShareDetail } from "@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/ShareDetail"
import {
  DEFAULT_SHARE_DETAILS_TAB,
  type ShareDetailsTab,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/shareDetailUtils"

interface SourceShareDetailProps {
  projectId: string
  snapshotId: string
  sourceShareId: string
  /** Route.id of the source share route, the key of its crumb */
  routeId: string
  activeTab: ShareDetailsTab
  onTabChange: (tab: ShareDetailsTab) => void
}

/**
 * The share a snapshot was taken of, opened from the snapshot's Source Share link:
 * Shares › my-share › my-snapshot › its-source-share. The end of the trail: links on this page open
 * the share's own addresses (Shares › its-source-share › …) instead of nesting further.
 */
export function SourceShareDetail({
  projectId,
  snapshotId,
  sourceShareId,
  routeId,
  activeTab,
  onTabChange,
}: SourceShareDetailProps) {
  const navigate = useNavigate()
  // Same queries (and cache entries) as the snapshot layout and ShareDetail
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId },
    { retry: false }
  )
  const { data: share } = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId: sourceShareId },
    { retry: false }
  )

  useSetBreadcrumb(routeId, share ? getSharedFileSystemDisplayName(share) : sourceShareId)

  // Not the share the snapshot was taken of: open the share at its own address
  const ownerShareId = snapshot?.share_id
  useRedirectWhenUnrelated(ownerShareId ? ownerShareId !== sourceShareId : undefined, () => {
    void navigate({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params: { projectId, shareId: sourceShareId },
      search: { tab: activeTab === DEFAULT_SHARE_DETAILS_TAB ? undefined : activeTab },
      replace: true,
    })
  })

  return (
    <ShareDetail
      key={sourceShareId}
      projectId={projectId}
      shareId={sourceShareId}
      activeTab={activeTab}
      onTabChange={onTabChange}
    />
  )
}
