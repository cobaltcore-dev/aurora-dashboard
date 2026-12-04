import { createFileRoute } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { Status } from "@cloudoperators/juno-ui-components"
import { TRPCClientError } from "@trpc/client"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { trpcReact } from "@/client/trpcClient"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { RouteIdLevelDefaultError } from "@/client/components/Errors/RouteIdLevelDefaultError"
import { KeypairDetailsView } from "./-components/KeypairDetailsView"
import { KeypairsAccessDenied } from "./-components/KeypairsAccessDenied"
import { BackToKeypairs } from "./-components/BackToKeypairs"

function KeypairErrorComponent() {
  return <RouteIdLevelDefaultError action={<BackToKeypairs />} />
}

export const Route = createFileRoute("/_auth/projects/$projectId/compute/keypairs/$keypairName")({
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
      return { keypairName: keypair?.name ?? null }
    } catch {
      return { keypairName: null }
    }
  },
  head: ({ loaderData, params }) => ({
    meta: [{ title: loaderData?.keypairName ?? params.keypairName }],
  }),
  errorComponent: KeypairErrorComponent,
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId, keypairName } = Route.useParams()

  const {
    data: keypair,
    status,
    error,
  } = trpcReact.compute.keypairs.getByName.useQuery({ project_id: projectId, keypairName })

  useSetBreadcrumb(Route.id, keypair?.name)

  if (status === "pending") {
    return (
      <>
        <ContentHeader title={keypairName} projectId={projectId} />
        <Status status="progress" title={t`Loading SSH Key Pair...`} />
      </>
    )
  }

  if (status === "error") {
    if (error instanceof TRPCClientError && error.data?.code === "FORBIDDEN") {
      return (
        <>
          <ContentHeader title={keypairName} projectId={projectId} />
          <KeypairsAccessDenied />
        </>
      )
    }

    if (error instanceof TRPCClientError && error.data?.code === "NOT_FOUND") {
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

    return (
      <>
        <ContentHeader title={keypairName} projectId={projectId} />
        <Status
          status="error"
          title={t`Failed to Load SSH Key Pair`}
          body={error instanceof Error ? error.message : t`An unexpected error occurred.`}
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
