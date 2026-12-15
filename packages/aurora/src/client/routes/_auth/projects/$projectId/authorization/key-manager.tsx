import { createFileRoute, Outlet, redirect, isRedirect, useNavigate, useMatch } from "@tanstack/react-router"
import { Button } from "@cloudoperators/juno-ui-components"
import { getServiceIndex } from "@/server/Authentication/helpers"
import { msg } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import type { RouteInfo } from "@/client/routes/routeInfo"

const KeyManagerErrorComponent = () => {
  const { t } = useLingui()
  const navigate = useNavigate()
  const { projectId } = Route.useParams()

  return (
    <RouteIdLevelDefaultError
      action={
        <Button
          variant="primary"
          onClick={() =>
            navigate({
              to: "/projects/$projectId/authorization/key-manager/secrets",
              params: { projectId },
            })
          }
        >
          {t`Back to Key Manager`}
        </Button>
      }
    />
  )
}

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/key-manager")({
  staticData: {
    section: "authorization",
    service: "key-manager",
    crumb: { text: msg`Key Manager` },
  } satisfies RouteInfo,
  beforeLoad: async ({ context, params }) => {
    const { trpcClient, enabledServices, deniedServices } = context
    const { projectId } = params
    // Honor the appConfig service visibility (allow/deny lists) the nav uses, so a direct URL
    // can't reach a service the operator disabled. Deny always wins, even with no allow list.
    const isEnabled =
      (!enabledServices || enabledServices.includes("key-manager")) && !deniedServices?.includes("key-manager")
    if (!isEnabled) {
      throw redirect({ to: "/projects/$projectId", params: { projectId } })
    }
    try {
      const availableServices = await trpcClient?.auth.getAvailableServices.query()
      const serviceIndex = getServiceIndex(availableServices ?? [])
      if (!serviceIndex["key-manager"]?.["barbican"]) {
        throw redirect({ to: "/projects/$projectId", params: { projectId } })
      }
    } catch (err) {
      if (isRedirect(err)) throw err
      // Network/tRPC error — redirect to project page rather than showing the error component
      throw redirect({ to: "/projects/$projectId", params: { projectId } })
    }
  },
  component: KeyManagerLayout,
  errorComponent: KeyManagerErrorComponent,
})

function KeyManagerLayout() {
  const { t } = useLingui()
  const { projectId } = Route.useParams() as { projectId: string }

  const secretsDetailMatch = useMatch({
    from: "/_auth/projects/$projectId/authorization/key-manager/secrets/$secretId",
    shouldThrow: false,
  })
  const containersDetailMatch = useMatch({
    from: "/_auth/projects/$projectId/authorization/key-manager/containers/$containerId",
    shouldThrow: false,
  })
  const ordersDetailMatch = useMatch({
    from: "/_auth/projects/$projectId/authorization/key-manager/orders/$orderId",
    shouldThrow: false,
  })

  const containersMatch = useMatch({
    from: "/_auth/projects/$projectId/authorization/key-manager/containers",
    shouldThrow: false,
  })
  const ordersMatch = useMatch({
    from: "/_auth/projects/$projectId/authorization/key-manager/orders",
    shouldThrow: false,
  })
  const title = containersMatch ? t`Containers` : ordersMatch ? t`Orders` : t`Secrets`

  // A detail page has its own title, so the list title is suppressed there.
  const isDetailRoute = Boolean(secretsDetailMatch ?? containersDetailMatch ?? ordersDetailMatch)

  return (
    <div>
      {!isDetailRoute && <ContentHeader title={title} projectId={projectId} />}
      <div className="mt-4">
        <Outlet />
      </div>
    </div>
  )
}
