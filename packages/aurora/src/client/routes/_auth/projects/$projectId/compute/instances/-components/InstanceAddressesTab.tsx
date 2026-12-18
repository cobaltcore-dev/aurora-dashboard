import { useLingui } from "@lingui/react/macro"
import { Link } from "@tanstack/react-router"
import {
  Badge,
  Button,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Message,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type { Server, ServerAddress } from "@/server/Compute/types/server"
import { trpcReact } from "@/client/trpcClient"
import type { ServerAddressLink } from "@/server/Compute/helpers/serverRelationHelpers"
import { EMPTY_VALUE, nestFloatingAddresses } from "../-utils/instanceDisplay"

function AddressLine({
  address,
  links,
  projectId,
  nested = false,
}: {
  address: ServerAddress
  links: ServerAddressLink[]
  projectId: string
  nested?: boolean
}) {
  const { t } = useLingui()
  const typeLabels: Record<string, string> = { fixed: t`Fixed`, floating: t`Floating` }
  const typeLabel = address.type ? (typeLabels[address.type] ?? address.type) : undefined
  const macAddress = address.mac_addr
  const candidates = links.filter(
    (link) =>
      link.address === address.addr &&
      link.type === address.type &&
      (!macAddress || link.macAddress?.toLowerCase() === macAddress.toLowerCase())
  )
  // Overlapping private address ranges must not create a link to an arbitrary port.
  const destination = candidates.length === 1 ? candidates[0] : undefined

  return (
    <Stack direction="horizontal" gap="2" alignment="center" wrap={true}>
      {nested && <span aria-hidden="true">↳</span>}
      {typeLabel && <Badge>{typeLabel}</Badge>}
      {address.addr ? (
        destination ? (
          <Link
            to={
              destination.type === "floating"
                ? "/projects/$projectId/network/floatingips/$floatingIpId"
                : "/projects/$projectId/network/ports/$portId"
            }
            params={
              destination.type === "floating"
                ? { projectId, floatingIpId: destination.id }
                : { projectId, portId: destination.id }
            }
            className="text-inherit no-underline hover:underline"
          >
            {address.addr}
          </Link>
        ) : (
          <span>{address.addr}</span>
        )
      ) : (
        <span>{EMPTY_VALUE}</span>
      )}
      {macAddress && <span>({t`MAC: ${macAddress}`})</span>}
    </Stack>
  )
}

/** One row per network; floating IPs are nested under the fixed IP they map to. */
export function InstanceAddressesTab({ instance, projectId }: { instance: Server; projectId: string }) {
  const { t } = useLingui()
  const networks = Object.entries(instance.addresses ?? {})
  const {
    data: links = [],
    status,
    refetch,
  } = trpcReact.compute.getServerAddressLinks.useQuery(
    { project_id: projectId, server_id: instance.id },
    {
      enabled: networks.some(([, addresses]) => addresses.some((address) => !!address.addr)),
      retry: false,
      refetchOnReconnect: false,
    }
  )

  return (
    <Stack direction="vertical" gap="4">
      {status === "error" && (
        <Message variant="warning">
          <Stack gap="2" alignment="center" wrap>
            <span>{t`Address links could not be loaded. IP addresses are still shown.`}</span>
            <Button size="xs" onClick={() => refetch()}>{t`Try Again`}</Button>
          </Stack>
        </Message>
      )}
      <DataGrid columns={2} cellVerticalAlignment="top" data-testid="instance-addresses">
        <DataGridRow>
          <DataGridHeadCell>{t`Network`}</DataGridHeadCell>
          <DataGridHeadCell>{t`Details`}</DataGridHeadCell>
        </DataGridRow>
        {networks.length > 0 ? (
          networks.map(([network, addresses]) => (
            <DataGridRow key={network} data-testid={`instance-addresses-${network}`}>
              <DataGridCell textContain="break-all">{network}</DataGridCell>
              <DataGridCell textContain="break-all">
                <Stack direction="vertical" gap="2">
                  {nestFloatingAddresses(addresses).map(({ address, floating }, index) => (
                    <Stack key={`${address.addr ?? "addr"}-${index}`} direction="vertical" gap="2">
                      <AddressLine address={address} links={links} projectId={projectId} />
                      {floating.map((floatingAddress, floatingIndex) => (
                        <AddressLine
                          key={`${floatingAddress.addr ?? "floating"}-${floatingIndex}`}
                          address={floatingAddress}
                          links={links}
                          projectId={projectId}
                          nested
                        />
                      ))}
                    </Stack>
                  ))}
                </Stack>
              </DataGridCell>
            </DataGridRow>
          ))
        ) : (
          <DataGridRow>
            <DataGridCell colSpan={2}>
              <Status status="empty" title={t`No Addresses`} body={t`This instance has no network addresses.`} />
            </DataGridCell>
          </DataGridRow>
        )}
      </DataGrid>
    </Stack>
  )
}
