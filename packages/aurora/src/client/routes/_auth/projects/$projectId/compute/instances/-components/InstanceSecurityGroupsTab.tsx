import { Link } from "@tanstack/react-router"
import { Trans, useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Button,
  DataGrid,
  DataGridCell,
  DataGridHeadCell,
  DataGridRow,
  Stack,
  Status,
} from "@cloudoperators/juno-ui-components"
import { NameIdCell, NAME_ID_LINK_CLASS } from "@/client/components/NameIdCell"

interface InstanceSecurityGroupsTabProps {
  instanceId: string
  projectId: string
}

/**
 * Security groups of the instance, resolved from its Neutron ports (Nova only reports names, and only
 * when its own Neutron lookup succeeds). Each group links to its detail page and lists the ports it applies to.
 */
export function InstanceSecurityGroupsTab({ instanceId, projectId }: InstanceSecurityGroupsTabProps) {
  const { t } = useLingui()
  const { data, status, error, refetch } = trpcReact.compute.getServerSecurityGroups.useQuery(
    { project_id: projectId, server_id: instanceId },
    { retry: false, refetchOnReconnect: false }
  )

  if (status === "pending") return <Status status="progress" title={t`Loading Security Groups…`} />

  if (status === "error") {
    return (
      <Status
        status="error"
        title={t`Failed to Load Security Groups`}
        body={
          error.data?.code === "FORBIDDEN"
            ? t`You do not have the required permissions to access this resource.`
            : error.message
        }
        action={
          <Button onClick={() => refetch()}>
            <Trans>Try Again</Trans>
          </Button>
        }
      />
    )
  }

  return (
    <DataGrid columns={2} cellVerticalAlignment="top" data-testid="instance-security-groups">
      <DataGridRow>
        <DataGridHeadCell>{t`Name / ID`}</DataGridHeadCell>
        <DataGridHeadCell>{t`Ports (IP / ID)`}</DataGridHeadCell>
      </DataGridRow>
      {data.length > 0 ? (
        data.map((securityGroup) => (
          <DataGridRow key={securityGroup.id}>
            <DataGridCell>
              <NameIdCell
                name={securityGroup.name}
                id={securityGroup.id}
                renderLink={(text) => (
                  <Link
                    state={{ crosslink: true }}
                    to="/projects/$projectId/network/securitygroups/$securityGroupId"
                    params={{ projectId, securityGroupId: securityGroup.id }}
                    className={NAME_ID_LINK_CLASS}
                  >
                    {text}
                  </Link>
                )}
              />
            </DataGridCell>
            <DataGridCell>
              <Stack direction="vertical" gap="2" className="min-w-0">
                {securityGroup.ports.map((port) => (
                  <NameIdCell
                    key={port.id}
                    name={port.ip_addresses.join(", ")}
                    id={port.id}
                    renderLink={(text) => (
                      <Link
                        state={{ crosslink: true }}
                        to="/projects/$projectId/network/ports/$portId"
                        params={{ projectId, portId: port.id }}
                        className={NAME_ID_LINK_CLASS}
                      >
                        {text}
                      </Link>
                    )}
                  />
                ))}
              </Stack>
            </DataGridCell>
          </DataGridRow>
        ))
      ) : (
        <DataGridRow>
          <DataGridCell colSpan={2}>
            <Status
              status="empty"
              title={t`No Security Groups`}
              body={t`The ports of this instance have no security groups.`}
            />
          </DataGridCell>
        </DataGridRow>
      )}
    </DataGrid>
  )
}
