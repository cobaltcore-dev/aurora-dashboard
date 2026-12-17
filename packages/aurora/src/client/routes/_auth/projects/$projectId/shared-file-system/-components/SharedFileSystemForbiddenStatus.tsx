import { useLingui } from "@lingui/react/macro"
import { Stack, Status } from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { useProjectId } from "@/client/hooks/useProjectId"

interface SharedFileSystemForbiddenStatusProps {
  body: string
  /** Adds the "Shared File System" page title above the status, for pages that render no header of their own. */
  withHeader?: boolean
  /** Shows the 403 code: a whole-route 403 (STATE-6). Defaults to `withHeader`. */
  pageLevel?: boolean
}

/**
 * 403 of the Shared File System scope: an error Status (user decision, as in the Network lists). At page/route
 * level (`pageLevel`, implied by `withHeader`) it shows code 403 (STATE-6); inside a Panel it has no code
 * (STATE-1). Optionally under the scope title.
 */
export function SharedFileSystemForbiddenStatus({
  body,
  withHeader = false,
  pageLevel = withHeader,
}: SharedFileSystemForbiddenStatusProps) {
  const { t } = useLingui()
  const projectId = useProjectId()

  const status = (
    <Status status="error" code={pageLevel ? 403 : undefined} title={t`Insufficient Permissions`} body={body} />
  )

  if (!withHeader) return status

  return (
    <Stack direction="vertical" gap="4">
      <ContentHeader title={t`Shared File System`} projectId={projectId} />
      {status}
    </Stack>
  )
}
