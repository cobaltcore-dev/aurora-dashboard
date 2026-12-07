import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { SecurityServiceLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetail"
import { SecurityServiceInShareNetwork } from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/SecurityServiceInShareNetwork"

function SecurityServiceDetailErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <SecurityServiceLoadError error={error} onRetry={handleRetry} />
}

// Shared File System › Shares › my-share › my-share-network › my-security-service
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.security_services.detail" },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Security Service` }] }),
  component: SecurityServiceInShareNetworkRoute,
  errorComponent: SecurityServiceDetailErrorComponent,
})

function SecurityServiceInShareNetworkRoute() {
  const { projectId, shareNetworkId, securityServiceId } = Route.useParams()
  const navigate = useNavigate()

  return (
    <SecurityServiceInShareNetwork
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      securityServiceId={securityServiceId}
      routeId={Route.id}
      onUnrelated={() =>
        void navigate({
          to: "/projects/$projectId/shared-file-system/security-services/$securityServiceId",
          params: { projectId, securityServiceId },
          replace: true,
        })
      }
    />
  )
}
