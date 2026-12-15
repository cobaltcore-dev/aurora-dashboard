import { Link } from "@tanstack/react-router"
import { Stack } from "@cloudoperators/juno-ui-components"
import ClipboardText from "@/client/components/ClipboardText"
import { NameIdCell, NAME_ID_LINK_CLASS } from "@/client/components/NameIdCell"
import { trpcReact } from "@/client/trpcClient"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"

export type SharedFileSystemLinkTarget = "share" | "shareNetwork" | "snapshot" | "network"

/**
 * The snapshot page a Source Share link is shown on: under its share's Snapshots tab
 * (`shares/$shareId/snapshots/$snapshotId`) or as a share's source snapshot
 * (`shares/$shareId/source-snapshot/$snapshotId`).
 */
export interface SnapshotPagePath {
  from: "snapshots" | "source-snapshot"
  shareId: string
  snapshotId: string
}

const UUID_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const QUERY_OPTIONS = { staleTime: 60_000, retry: false, refetchOnReconnect: false } as const

/**
 * A link from a detail view to a related Shared File System resource, as the volume's Source volume
 * (`SourceVolumeLink`): the name links to the resource, with its copyable ID beneath (`NameIdCell`,
 * #1534). An unnamed resource shows "- -" and links the ID line instead.
 * The name is resolved with the resource's own detail query (cached, shared with its detail page).
 * While it loads, when it fails, without read permission or when linkable=false, only the copyable
 * ID is shown, without a link.
 * The Neutron network (other service) shows its name when the caller passes one (resolved by the BFF),
 * and its ID otherwise, linked in the same style, without a lookup here.
 * Callers render "- -" themselves when the ID is missing.
 */
export function SharedFileSystemIdLink(props: {
  target: SharedFileSystemLinkTarget
  id: string
  projectId: string
  linkable?: boolean
  /**
   * The share the link is shown on. A share network or the source snapshot opens under it, so the
   * breadcrumb leads back to that share (Shared File System › Shares › my-share › my-share-network).
   * Without it, a snapshot opens under the share it belongs to. Ignored for other targets.
   */
  viaShareId?: string
  /**
   * The snapshot page the Source Share link is shown on. The share opens under it, so the
   * breadcrumb continues the trail (Shares › my-share › my-snapshot › its-source-share).
   * Ignored for other targets.
   */
  viaSnapshot?: SnapshotPagePath
  /** Neutron network only: the name resolved by the BFF. Other targets ignore it. */
  name?: string | null
}) {
  const { target, id, projectId, linkable = true, name } = props
  if (target !== "network") return <ResolvedSharedFileSystemLink {...props} target={target} />
  // stopPropagation: the link can sit inside a clickable DataGrid row
  if (name?.trim()) {
    return (
      <NameIdCell
        name={name}
        id={id}
        renderLink={
          linkable
            ? (text) => (
                <Link
                  to="/projects/$projectId/network/networks/$networkId"
                  params={{ projectId, networkId: id }}
                  className={NAME_ID_LINK_CLASS}
                  onClick={(e) => e.stopPropagation()}
                >
                  {text}
                </Link>
              )
            : undefined
        }
      />
    )
  }
  if (!linkable) return <ClipboardText text={id} className="wrap-anywhere" />
  // A Neutron network without a resolved name: linked by its ID. The copy affordance sits beside
  // the link, not inside the anchor (I12), revealed on hover over the whole line (#1527, #1534).
  return (
    <Stack direction="horizontal" gap="0.5" className="group min-w-0 items-center">
      <Link
        state={{ crosslink: true }}
        to="/projects/$projectId/network/networks/$networkId"
        params={{ projectId, networkId: id }}
        className={NAME_ID_LINK_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        {id}
      </Link>
      <ClipboardText text={id} iconOnly revealOnGroupHover />
    </Stack>
  )
}

function ResolvedSharedFileSystemLink({
  target,
  id,
  projectId,
  linkable = true,
  viaShareId,
  viaSnapshot,
}: {
  target: Exclude<SharedFileSystemLinkTarget, "network">
  id: string
  projectId: string
  linkable?: boolean
  /** See `SharedFileSystemIdLink` */
  viaShareId?: string
  /** See `SharedFileSystemIdLink` */
  viaSnapshot?: SnapshotPagePath
}) {
  const permissions = useSharedFileSystemPermissions(projectId, linkable)
  const lookup = linkable && UUID_PATTERN.test(id)

  const share = trpcReact.sharedFileSystem.getShareById.useQuery(
    { project_id: projectId, shareId: id },
    { ...QUERY_OPTIONS, enabled: lookup && target === "share" && permissions.canReadShares }
  )
  const shareNetwork = trpcReact.sharedFileSystem.getShareNetworkById.useQuery(
    { project_id: projectId, shareNetworkId: id },
    { ...QUERY_OPTIONS, enabled: lookup && target === "shareNetwork" && permissions.canReadShareNetworks }
  )
  const snapshot = trpcReact.sharedFileSystem.getSnapshotById.useQuery(
    { project_id: projectId, snapshotId: id },
    { ...QUERY_OPTIONS, enabled: lookup && target === "snapshot" && permissions.canReadSnapshots }
  )

  const copyableId = <ClipboardText text={id} className="wrap-anywhere" />
  if (!linkable) return copyableId

  const query = target === "share" ? share : target === "shareNetwork" ? shareNetwork : snapshot
  if (query.status !== "success") return copyableId
  const name = query.data.name

  const renderLink = (text: string) => {
    switch (target) {
      case "share":
        if (viaSnapshot?.from === "snapshots") {
          return (
            <Link
              to="/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId/source-share/$sourceShareId"
              params={{
                projectId,
                shareId: viaSnapshot.shareId,
                snapshotId: viaSnapshot.snapshotId,
                sourceShareId: id,
              }}
              className={NAME_ID_LINK_CLASS}
            >
              {text}
            </Link>
          )
        }
        if (viaSnapshot?.from === "source-snapshot") {
          return (
            <Link
              to="/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId/source-share/$sourceShareId"
              params={{
                projectId,
                shareId: viaSnapshot.shareId,
                snapshotId: viaSnapshot.snapshotId,
                sourceShareId: id,
              }}
              className={NAME_ID_LINK_CLASS}
            >
              {text}
            </Link>
          )
        }
        return (
          <Link
            to="/projects/$projectId/shared-file-system/shares/$shareId"
            state={{ crosslink: true }}
            params={{ projectId, shareId: id }}
            className={NAME_ID_LINK_CLASS}
          >
            {text}
          </Link>
        )
      case "shareNetwork":
        return viaShareId ? (
          <Link
            to="/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId"
            params={{ projectId, shareId: viaShareId, shareNetworkId: id }}
            className={NAME_ID_LINK_CLASS}
          >
            {text}
          </Link>
        ) : (
          <Link
            to="/projects/$projectId/shared-file-system/share-networks/$shareNetworkId"
            state={{ crosslink: true }}
            params={{ projectId, shareNetworkId: id }}
            className={NAME_ID_LINK_CLASS}
          >
            {text}
          </Link>
        )
      case "snapshot":
        // A snapshot has no address of its own: it opens as the source snapshot of the share it is
        // shown on, or else under the share it belongs to
        return viaShareId ? (
          <Link
            to="/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId"
            params={{ projectId, shareId: viaShareId, snapshotId: id }}
            className={NAME_ID_LINK_CLASS}
          >
            {text}
          </Link>
        ) : (
          <Link
            to="/projects/$projectId/shared-file-system/shares/$shareId/snapshots/$snapshotId"
            params={{ projectId, shareId: snapshotOwnerId as string, snapshotId: id }}
            className={NAME_ID_LINK_CLASS}
          >
            {text}
          </Link>
        )
    }
  }

  // Neither the share it is shown on nor the share it belongs to: nowhere to open the snapshot
  const snapshotOwnerId = target === "snapshot" ? snapshot.data?.share_id : undefined
  if (target === "snapshot" && !viaShareId && !snapshotOwnerId) return copyableId

  return <NameIdCell name={name && name !== id ? name : undefined} id={id} renderLink={renderLink} />
}
