import { useLingui } from "@lingui/react/macro"
import { Button, Status } from "@cloudoperators/juno-ui-components"
import { SharedFileSystemForbiddenMessage } from "./SharedFileSystemForbiddenMessage"
import { SharedFileSystemUnauthorizedRedirect } from "./SharedFileSystemUnauthorizedRedirect"

interface SharedFileSystemPanelLoadErrorProps {
  error: unknown
  onRetry: () => void
  notFoundTitle: string
  notFoundDescription: string
  forbiddenDescription: string
  errorTitle: string
  errorDescription: string
}

/**
 * Error state of a Shared File System detail Panel (query error state). Unlike the page version
 * (`SharedFileSystemDetailLoadError`) it has no "Back to …" / "Home" buttons: they would leave the
 * page the Panel is open on.
 */
export function SharedFileSystemPanelLoadError({
  error,
  onRetry,
  notFoundTitle,
  notFoundDescription,
  forbiddenDescription,
  errorTitle,
  errorDescription,
}: SharedFileSystemPanelLoadErrorProps) {
  const { t } = useLingui()

  const errorCode = (error as { data?: { code?: string } } | null)?.data?.code ?? "UNKNOWN_ERROR"

  if (errorCode === "NOT_FOUND" || errorCode === "BAD_REQUEST") {
    return <Status status="error" code={404} title={notFoundTitle} body={notFoundDescription} />
  }

  if (errorCode === "FORBIDDEN") {
    return <SharedFileSystemForbiddenMessage body={forbiddenDescription} />
  }

  if (errorCode === "UNAUTHORIZED") {
    return <SharedFileSystemUnauthorizedRedirect />
  }

  return (
    <Status
      status="error"
      title={errorTitle}
      body={errorDescription}
      action={<Button size="xs" label={t`Try Again`} onClick={onRetry} />}
    />
  )
}
