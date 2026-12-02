import { useNavigate } from "@tanstack/react-router"
import { Trans } from "@lingui/react/macro"
import { Button, ButtonRow } from "@cloudoperators/juno-ui-components"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"
import { useProjectId } from "@/client/hooks/useProjectId"
import { SharedFileSystemForbiddenMessage } from "./SharedFileSystemForbiddenMessage"
import { SharedFileSystemUnauthorizedRedirect } from "./SharedFileSystemUnauthorizedRedirect"

type BackTarget = "shares" | "share-networks" | "security-services"

interface SharedFileSystemDetailLoadErrorProps {
  error: unknown
  onRetry: () => void
  notFoundTitle: string
  notFoundDescription: string
  forbiddenDescription: string
  errorTitle: string
  errorDescription: string
  backTarget?: BackTarget
}

interface BackButtonsProps {
  backTarget: BackTarget
  projectId: string
  onRetry?: () => void
}

function BackButtons({ backTarget, projectId, onRetry }: BackButtonsProps) {
  const navigate = useNavigate()

  const handleBackClick = () => {
    if (backTarget === "share-networks") {
      navigate({
        to: "/projects/$projectId/shared-file-system/share-networks",
        params: { projectId },
      })
    } else if (backTarget === "security-services") {
      navigate({
        to: "/projects/$projectId/shared-file-system/security-services",
        params: { projectId },
      })
    } else {
      navigate({
        to: "/projects/$projectId/shared-file-system/shares",
        params: { projectId },
      })
    }
  }

  const handleHomeClick = () => {
    navigate({
      to: "/projects/$projectId",
      params: { projectId },
    })
  }

  return (
    <ButtonRow>
      <Button variant="primary" onClick={handleBackClick}>
        {backTarget === "share-networks" ? (
          <Trans>Back to Share Networks</Trans>
        ) : backTarget === "security-services" ? (
          <Trans>Back to Security Services</Trans>
        ) : (
          <Trans>Back to Shares</Trans>
        )}
      </Button>
      <Button onClick={handleHomeClick}>
        <Trans>Home</Trans>
      </Button>
      {onRetry && (
        <Button onClick={onRetry}>
          <Trans>Try Again</Trans>
        </Button>
      )}
    </ButtonRow>
  )
}

/**
 * Error state shared by the Shared File System detail pages (route error component and query error state).
 */
export function SharedFileSystemDetailLoadError({
  error,
  onRetry,
  notFoundTitle,
  notFoundDescription,
  forbiddenDescription,
  errorTitle,
  errorDescription,
  backTarget = "shares",
}: SharedFileSystemDetailLoadErrorProps) {
  const projectId = useProjectId()

  const errorCode = (error as { data?: { code?: string } } | null)?.data?.code ?? "UNKNOWN_ERROR"

  if (errorCode === "NOT_FOUND" || errorCode === "BAD_REQUEST") {
    return (
      <RouteIdLevelDefaultError
        code={404}
        errorTitle={notFoundTitle}
        errorDescription={notFoundDescription}
        action={<BackButtons backTarget={backTarget} projectId={projectId} />}
      />
    )
  }

  if (errorCode === "FORBIDDEN") {
    return <SharedFileSystemForbiddenMessage withHeader body={forbiddenDescription} />
  }

  if (errorCode === "UNAUTHORIZED") {
    return <SharedFileSystemUnauthorizedRedirect />
  }

  // Generic error (retryable)
  return (
    <RouteIdLevelDefaultError
      code={null}
      errorTitle={errorTitle}
      errorDescription={errorDescription}
      action={<BackButtons backTarget={backTarget} projectId={projectId} onRetry={onRetry} />}
    />
  )
}
