import { Trans } from "@lingui/react/macro"
import { ContentHeading, Stack } from "@cloudoperators/juno-ui-components"
import { type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import { StatusLabel } from "@/client/components/StatusLabel"
import ClipboardText from "@/client/components/ClipboardText"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { SharedFileSystemDescriptionList } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDescriptionList"
import { getSecurityServiceTypeLabel } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/securityServiceUtils"
import { parseManilaTimestamp } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/utils/shareListUtils"
import { SecurityServicePasswordField } from "./SecurityServicePasswordField"

interface SecurityServiceDetailsViewProps {
  securityService: SecurityService
  projectId: string
  /** `panel`: one column without the heading (user decision, departs from DETAIL-2); `page` is the full detail page */
  variant?: "page" | "panel"
}

export function SecurityServiceDetailsView({
  securityService,
  projectId,
  variant = "page",
}: SecurityServiceDetailsViewProps) {
  const { id, name, type, status, dns_ip, server, domain, user, ou, description, created_at, updated_at } =
    securityService

  const items: DetailListItem[] = [
    {
      label: <Trans>ID</Trans>,
      value: <ClipboardText text={id} />,
    },
    { label: <Trans>Name</Trans>, value: name },
    {
      label: <Trans>Type</Trans>,
      value: getSecurityServiceTypeLabel(type),
    },
    {
      label: <Trans>Status</Trans>,
      value: status ? <StatusLabel value={status} /> : undefined,
    },
    { label: <Trans>DNS IP</Trans>, value: dns_ip },
    { label: <Trans>Server</Trans>, value: server },
    { label: <Trans>Domain</Trans>, value: domain },
    { label: <Trans>User</Trans>, value: user },
    {
      label: <Trans>Password</Trans>,
      value: <SecurityServicePasswordField key={id} projectId={projectId} securityServiceId={id} />,
      truncate: false,
    },
    { label: <Trans>Organizational Unit</Trans>, value: ou },
    { label: <Trans>Description</Trans>, value: description },
    {
      label: <Trans>Created</Trans>,
      value: parseManilaTimestamp(created_at)?.toLocaleString(),
    },
    {
      label: <Trans>Updated</Trans>,
      value: parseManilaTimestamp(updated_at)?.toLocaleString(),
    },
  ]

  if (variant === "panel") return <SharedFileSystemDescriptionList items={items} singleColumn />

  return (
    <Stack direction="vertical" gap="2" className="mt-6">
      <ContentHeading>
        <Trans>General Security Service Data</Trans>
      </ContentHeading>
      <SharedFileSystemDescriptionList items={items} />
    </Stack>
  )
}
