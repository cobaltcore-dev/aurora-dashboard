import { useLingui } from "@lingui/react/macro"
import { Stack, DataGridToolbar } from "@cloudoperators/juno-ui-components"
import { trpcReact } from "@/client/trpcClient"
import { useProjectId } from "@/client/hooks"
import { KeypairsAccessDenied } from "./KeypairsAccessDenied"
import { KeypairListContainer } from "./KeypairListContainer"

export const Keypairs = () => {
  const { t } = useLingui()
  const projectId = useProjectId()

  const [[keypairs, permissions]] = trpcReact.useSuspenseQueries((q) => [
    q.compute.keypairs.list({ project_id: projectId }, { retry: false }),
    q.compute.canUser(
      // Smart pre-fetch. Request keypairs:show even though the list page only uses canList.
      // That's intentional as result cached with staleTime: Infinity for when the detail page needs canShow.
      { project_id: projectId, permission: ["keypairs:list", "keypairs:show"] },
      { retry: false, staleTime: Infinity, select: ([canList]) => ({ canList }) }
    ),
  ])

  if (!permissions.canList) {
    return <KeypairsAccessDenied />
  }

  const keypairCount = keypairs.length

  return (
    <>
      <DataGridToolbar>
        <Stack distribution="end" alignment="center" className="text-theme-light text-sm">
          <span>{t`Showing ${keypairCount} SSH key pairs`}</span>
        </Stack>
      </DataGridToolbar>
      <KeypairListContainer keypairs={keypairs} />
    </>
  )
}
