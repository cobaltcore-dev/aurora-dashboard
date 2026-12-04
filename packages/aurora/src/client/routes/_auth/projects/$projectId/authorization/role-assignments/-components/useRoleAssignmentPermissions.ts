import { trpcReact } from "@/client/trpcClient"

export function useRoleAssignmentPermissions(projectId: string) {
  const query = trpcReact.roleAssignments.canUser.useQuery(
    {
      project_id: projectId,
      permission: ["identity:assignments:list", "identity:roles:list"],
    },
    { staleTime: Infinity, retry: false, refetchOnWindowFocus: false }
  )
  return {
    canListAssignments: query.data?.[0] ?? false,
    canListRoles: query.data?.[1] ?? false,
    isLoading: query.isLoading,
    isError: query.isError,
  }
}
