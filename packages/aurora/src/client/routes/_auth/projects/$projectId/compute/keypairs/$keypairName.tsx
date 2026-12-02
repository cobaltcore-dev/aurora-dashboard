import { createFileRoute } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"

// T-03 PLACEHOLDER: minimal detail route so the T-02 list's row navigation and
// "Show Details" action resolve to a real page. The full detail view (getKeypairByName
// server procedure, metadata + public key, copy affordances, states) is built in T-03.
export const Route = createFileRoute("/_auth/projects/$projectId/compute/keypairs/$keypairName")({
  staticData: {
    section: "compute",
    service: "keypairs",
    analytics: {
      name: "compute.keypairs.detail",
    },
  } satisfies RouteInfo,
  head: () => ({ meta: [{ title: t`Keypair` }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId, keypairName } = Route.useParams()

  return <ContentHeader title={keypairName || t`Keypair`} projectId={projectId} />
}
