import { createFileRoute } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { TRPCClientError } from "@trpc/client"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"
import { KeypairDetailsView } from "./-components/KeypairDetailsView"
import { KeypairsAccessDenied } from "./-components/KeypairsAccessDenied"
import { BackToKeypairs } from "./-components/BackToKeypairs"

function KeypairErrorComponent() {
  return <RouteIdLevelDefaultError action={<BackToKeypairs />} />
}

export const Route = createFileRoute("/_auth/projects/$projectId/compute/ssh-key-pairs/$keypairName")({
  staticData: {
    section: "compute",
    service: "keypairs",
    analytics: {
      name: "compute.keypairs.detail",
    },
  } satisfies RouteInfo,
  loader: async ({ context, params }) => {
    try {
      const keypair = await context.trpcClient?.compute.keypairs.getByName.query({
        project_id: params.projectId,
        keypairName: params.keypairName,
      })
      return { keypair: keypair ?? null, errorCode: null as string | null, errorMessage: null as string | null }
    } catch (e) {
      return {
        keypair: null,
        errorCode: e instanceof TRPCClientError ? (e.data?.code ?? null) : null,
        errorMessage: e instanceof Error ? e.message : null,
      }
    }
  },
  head: ({ loaderData, params }) => ({
    meta: [{ title: loaderData?.keypair?.name ?? params.keypairName }],
  }),
  errorComponent: KeypairErrorComponent,
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId, keypairName } = Route.useParams()
  const { keypair, errorCode, errorMessage } = Route.useLoaderData()

  useSetBreadcrumb(Route.id, keypair?.name)

  if (errorCode === "FORBIDDEN") {
    return (
      <>
        <ContentHeader title={keypairName} projectId={projectId} />
        <KeypairsAccessDenied />
      </>
    )
  }

  if (errorCode === "NOT_FOUND") {
    return (
      <>
        <ContentHeader title={keypairName} projectId={projectId} />
        <Status
          status="error"
          code={404}
          title={t`SSH Key Pair Not Found`}
          body={t`The SSH key pair "${keypairName}" could not be found. It may have been deleted.`}
          action={<BackToKeypairs />}
        />
      </>
    )
  }

  if (errorCode || !keypair) {
    return (
      <>
        <ContentHeader title={keypairName} projectId={projectId} />
        <Status
          status="error"
          title={t`Failed to Load SSH Key Pair`}
          body={errorMessage ?? t`An unexpected error occurred.`}
          action={<BackToKeypairs />}
        />
      </>
    )
  }

  return (
    <>
      <ContentHeader title={keypair.name} projectId={projectId} />
      <KeypairDetailsView keypair={keypair} />
    </>
  )
}
