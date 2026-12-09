import { useLingui } from "@lingui/react/macro"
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
import ClipboardText from "@/client/components/ClipboardText"
import { EMPTY_VALUE, nestFloatingAddresses } from "../-utils/instanceDisplay"

function AddressLine({ address, nested = false }: { address: ServerAddress; nested?: boolean }) {
  const { t } = useLingui()
  const typeLabels: Record<string, string> = { fixed: t`Fixed`, floating: t`Floating` }
  const typeLabel = address.type ? (typeLabels[address.type] ?? address.type) : undefined
  const macAddress = address.mac_addr

  return (
    <Stack direction="horizontal" gap="2" alignment="center" wrap={true} className="min-w-0">
      {nested && (
        <span aria-hidden="true" className="text-theme-light">
          ↳
        </span>
      )}
      {typeLabel && <Badge>{typeLabel}</Badge>}
      {address.addr ? (
        <ClipboardText text={address.addr} className="text-theme-high font-bold" />
      ) : (
        <span>{EMPTY_VALUE}</span>
      )}
      {macAddress && <span className="text-theme-light break-all">({t`MAC: ${macAddress}`})</span>}
    </Stack>
  )
}

/** One row per network; floating IPs are nested under the fixed IP they map to. */
export function InstanceAddressesTab({ instance }: { instance: Server }) {
  const { t } = useLingui()
  const networks = Object.entries(instance.addresses ?? {})

  return (
    <DataGrid columns={2} data-testid="instance-addresses">
      <DataGridRow>
        <DataGridHeadCell>{t`Network`}</DataGridHeadCell>
        <DataGridHeadCell>{t`Details`}</DataGridHeadCell>
      </DataGridRow>
      {networks.length > 0 ? (
        networks.map(([network, addresses]) => (
          <DataGridRow key={network} data-testid={`instance-addresses-${network}`}>
            <DataGridCell>
              <span className="text-theme-high font-bold break-all">{network}</span>
            </DataGridCell>
            <DataGridCell>
              <Stack direction="vertical" gap="2" className="min-w-0">
                {nestFloatingAddresses(addresses).map(({ address, floating }, index) => (
                  <Stack key={`${address.addr ?? "addr"}-${index}`} direction="vertical" gap="2">
                    <AddressLine address={address} />
                    {floating.map((floatingAddress, floatingIndex) => (
                      <AddressLine
                        key={`${floatingAddress.addr ?? "floating"}-${floatingIndex}`}
                        address={floatingAddress}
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
