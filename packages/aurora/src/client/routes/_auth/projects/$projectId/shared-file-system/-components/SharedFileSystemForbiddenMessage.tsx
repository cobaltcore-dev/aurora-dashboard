import { useParams } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { Message, Stack } from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"

interface SharedFileSystemForbiddenMessageProps {
  body: string
  /** Adds the "Shared File System" page title above the message, for pages that render no header of their own. */
  withHeader?: boolean
}

/** Page-level 403 of the Shared File System scope: an info Message, optionally under the scope title. */
export function SharedFileSystemForbiddenMessage({ body, withHeader = false }: SharedFileSystemForbiddenMessageProps) {
  const { t } = useLingui()
  const { projectId } = useParams({ strict: false })

  const message = (
    <Message variant="info" title={t`Insufficient Permissions`}>
      {body}
    </Message>
  )

  if (!withHeader) return message

  return (
    <Stack direction="vertical" gap="4">
      <ContentHeader title={t`Shared File System`} projectId={projectId as string} />
      {message}
    </Stack>
  )
}
