import { Link } from "@tanstack/react-router"
import { trpcReact } from "@/client/trpcClient"

export function ServerLink({ id, projectId }: { id: string; projectId: string }) {
  const { data, error } = trpcReact.volume.getAttachedServer.useQuery(
    { project_id: projectId, serverId: id },
    { retry: false, refetchOnReconnect: false, staleTime: 60_000 }
  )
  const name = error ? undefined : data?.name?.trim()

  return (
    <Link
      state={{ crosslink: true }}
      to="/projects/$projectId/compute/instances/$instanceId"
      params={{ projectId, instanceId: id }}
      className="block break-all whitespace-normal text-inherit no-underline hover:underline"
      onClick={(event) => event.stopPropagation()}
    >
      {name && name !== id ? (
        <>
          <span className="block">{name}</span> <span className="text-theme-light block text-sm">{id}</span>
        </>
      ) : (
        id
      )}
    </Link>
  )
}
