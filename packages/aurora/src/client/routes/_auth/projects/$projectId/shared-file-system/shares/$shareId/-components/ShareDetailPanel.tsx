import { useNavigate } from "@tanstack/react-router"
import { Panel, PanelBody } from "@cloudoperators/juno-ui-components"
import type { Share } from "@/server/SharedFileSystem/types/share"
import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { usePanelFocus, type OpenedPanel } from "@/client/hooks/usePanelState"
import { getSharedFileSystemDisplayName } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"
import { useRedirectWhenUnrelated } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/useRedirectWhenUnrelated"
import { ShareSnapshotPanelContent } from "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotPanelContent"
import { SHARED_FILE_SYSTEM_PANEL_CLASS_NAME } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/sharedFileSystemPanelUtils"
import type { SharePanelKind } from "./shareDetailUtils"

interface ShareDetailPanelProps {
  projectId: string
  share: Share
  openedPanel?: OpenedPanel<SharePanelKind>
  onClose: () => void
}

/**
 * The one Panel of the share detail page (Juno's Panel has a fixed element id, so two on a page would
 * clash). Its content follows `openedPanel`: a snapshot of this share, or the share's source snapshot.
 */
export function ShareDetailPanel({ projectId, share, openedPanel, onClose }: ShareDetailPanelProps) {
  const navigate = useNavigate()
  const permissions = useSharedFileSystemPermissions(projectId)
  const focusRef = usePanelFocus(!!openedPanel)

  // Same cache entry as the Panel content
  const { data: snapshot } = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId: openedPanel?.id ?? "" },
    { retry: false, enabled: !!openedPanel && permissions.canReadSnapshots }
  )

  // Anyone can type any share/snapshot pair into the URL: once the data shows the snapshot is not
  // this share's (or not its source snapshot), leave for the owner share's snapshot Panel
  const ownerShareId = snapshot?.share_id
  const isUnrelated =
    openedPanel && ownerShareId
      ? openedPanel.kind === "snapshot"
        ? ownerShareId !== share.id
        : share.snapshot_id !== openedPanel.id
      : undefined

  useRedirectWhenUnrelated(isUnrelated, () => {
    if (!openedPanel || !ownerShareId) return
    void navigate({
      to: "/projects/$projectId/shared-file-system/shares/$shareId",
      params: { projectId, shareId: ownerShareId },
      search: { tab: "snapshots", panel: "snapshot", id: openedPanel.id },
      replace: true,
    })
  })

  return (
    <Panel
      size="large"
      className={SHARED_FILE_SYSTEM_PANEL_CLASS_NAME}
      opened={!!openedPanel}
      closeable
      onClose={onClose}
      heading={snapshot ? getSharedFileSystemDisplayName(snapshot) : openedPanel?.id}
    >
      <PanelBody>
        {openedPanel && (
          <div ref={focusRef} tabIndex={-1}>
            <ShareSnapshotPanelContent
              key={openedPanel.id}
              projectId={projectId}
              snapshotId={openedPanel.id}
              currentShareId={share.id}
            />
          </div>
        )}
      </PanelBody>
    </Panel>
  )
}
