import { useLingui } from "@lingui/react/macro"
import { ContentHeading, Stack } from "@cloudoperators/juno-ui-components"
import type { ShareServerWithDetails } from "@/server/SharedFileSystem/types/shareServer"
import ClipboardText from "@/client/components/ClipboardText"
import { StatusLabel } from "@/client/components/StatusLabel"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/shareListUtils"

interface ShareServerDetailsViewProps {
  shareServer: ShareServerWithDetails
}

export function ShareServerDetailsView({ shareServer }: ShareServerDetailsViewProps) {
  const { t } = useLingui()

  // Share Network (name + UUID vertical stack, or one, or - -)
  const shareNetworkValue = (() => {
    const name = shareServer.share_network_name?.trim()
    const id = shareServer.share_network_id?.trim()

    if (name && id) {
      return (
        <Stack direction="vertical" gap="0.5" className="min-w-0">
          <span>{name}</span>
          <ClipboardText text={id} className="text-theme-light text-sm" />
        </Stack>
      )
    }
    if (name) return name
    if (id) return <ClipboardText text={id} />
    return undefined
  })()

  const yesNo = (value: boolean | null | undefined) => (value == null ? undefined : value ? t`Yes` : t`No`)

  const items: DetailListItem[] = [
    { label: t`ID`, value: <ClipboardText text={shareServer.id} /> },
    { label: t`Status`, value: <StatusLabel value={shareServer.status} /> },
    { label: t`Host`, value: shareServer.host },
    { label: t`Share Network`, value: shareNetworkValue },
    {
      label: t`Share Network Subnet ID`,
      value: shareServer.share_network_subnet_id ? (
        <ClipboardText text={shareServer.share_network_subnet_id} />
      ) : undefined,
    },
    { label: t`Backend Identifier`, value: shareServer.identifier },
    { label: t`Task State`, value: shareServer.task_state },
    {
      label: t`Source Share Server ID`,
      value: shareServer.source_share_server_id ? (
        <ClipboardText text={shareServer.source_share_server_id} />
      ) : undefined,
    },
    { label: t`Auto-Deletable`, value: yesNo(shareServer.is_auto_deletable) },
    { label: t`Security Service Update Support`, value: yesNo(shareServer.security_service_update_support) },
    { label: t`Created`, value: parseManilaTimestamp(shareServer.created_at)?.toLocaleString() },
    { label: t`Updated`, value: parseManilaTimestamp(shareServer.updated_at)?.toLocaleString() },
  ]

  // Backend Details — only shown when user has share_server:details permission and data exists
  const backendDetails = shareServer.backend_details
  const backendItems: DetailListItem[] = backendDetails
    ? Object.entries(backendDetails)
        .filter(([, value]) => value != null)
        .map(([key, value]) => ({
          label: key,
          value: typeof value === "string" ? value : JSON.stringify(value),
        }))
    : []

  return (
    <Stack direction="vertical" gap="6" className="mt-6">
      <Stack direction="vertical" gap="2">
        <ContentHeading>{t`General Share Server Data`}</ContentHeading>
        <SharedFileSystemDescriptionList items={items} />
      </Stack>
      {backendItems.length > 0 && (
        <Stack direction="vertical" gap="2">
          <ContentHeading>{t`Backend Details`}</ContentHeading>
          <SharedFileSystemDescriptionList items={backendItems} />
        </Stack>
      )}
    </Stack>
  )
}
