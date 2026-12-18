import { useLingui } from "@lingui/react/macro"
import { Link } from "@tanstack/react-router"
import {
  Badge,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import type { Server, ServerAddress } from "@/server/Compute/types/server"
import { trpcReact } from "@/client/trpcClient"
import type { ServerAddressLink } from "@/server/Compute/helpers/serverRelationHelpers"
import { EMPTY_VALUE, nestFloatingAddresses } from "../-utils/instanceDisplay"

const LINK_CLASS = "text-inherit no-underline hover:underline"

function AddressValue({ address, link, projectId }: { address?: string; link?: ServerAddressLink; projectId: string }) {
  if (!address) return <span>{EMPTY_VALUE}</span>
  if (link?.type === "floating")
    return (
      <Link
        to="/projects/$projectId/network/floatingips/$floatingIpId"
        params={{ projectId, floatingIpId: link.id }}
        className={LINK_CLASS}
      >
        {address}
      </Link>
    )
  if (link)
    return (
      <Link
        to="/projects/$projectId/network/ports/$portId"
        params={{ projectId, portId: link.id }}
        className={LINK_CLASS}
      >
        {address}
      </Link>
    )
  return <span>{address}</span>
}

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
  // The MAC separates identical private IPs on different networks; anything still ambiguous stays plain text.
  const matches = links.filter((l) => l.address === address.addr && (!macAddress || l.macAddress === macAddress))
  const link = matches.length === 1 ? matches[0] : undefined

  return (
    <Stack direction="horizontal" gap="2" alignment="center" wrap={true}>
      {nested && <span aria-hidden="true">↳</span>}
      {typeLabel && <Badge>{typeLabel}</Badge>}
      <AddressValue address={address.addr ?? undefined} link={link} projectId={projectId} />
      {macAddress && <span>({t`MAC: ${macAddress}`})</span>}
    </Stack>
  )
}

/** One row per network; floating IPs are nested under the fixed IP they map to. */
export function InstanceAddressesTab({ instance, projectId }: { instance: Server; projectId: string }) {
  const { t } = useLingui()
  const networks = Object.entries(instance.addresses ?? {})
  const { data: links = [] } = trpcReact.compute.getServerAddressLinks.useQuery(
    { project_id: projectId, server_id: instance.id },
    { enabled: networks.length > 0, retry: false, refetchOnReconnect: false }
  )

  return (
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
  )
}
