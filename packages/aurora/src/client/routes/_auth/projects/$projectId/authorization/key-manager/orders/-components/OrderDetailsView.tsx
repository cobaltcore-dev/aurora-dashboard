import { useState } from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Status,
  Stack,
  Button,
  PopupMenu,
  PopupMenuToggle,
  PopupMenuItem,
  PopupMenuOptions,
} from "@cloudoperators/juno-ui-components"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { TwoColumnDescriptionList, type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import ClipboardText from "@/client/components/ClipboardText"
import { uuidFromRef } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/keyManagerUtils"
import { StatusLabel } from "@/client/components/StatusLabel"
import { useKeyManagerPermissions } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/useKeyManagerPermissions"
import { DeleteOrderModal } from "./DeleteOrderModal"

interface OrderDetailsViewProps {
  projectId: string
  orderId: string
}

export function OrderDetailsView({ projectId, orderId }: OrderDetailsViewProps) {
  const { t } = useLingui()
  const navigate = useNavigate()
  const [showDelete, setShowDelete] = useState(false)
  const { permissions, isLoading: permissionsLoading } = useKeyManagerPermissions(projectId, [
    "key-manager:orders:get",
    "key-manager:orders:delete",
  ])
  const canGet = permissions["key-manager:orders:get"]
  const canDelete = permissions["key-manager:orders:delete"]
  const {
    data: order,
    isLoading,
    isError,
    error,
  } = trpcReact.keyManager.getOrder.useQuery(
    {
      project_id: projectId,
      orderId,
    },
    { enabled: canGet }
  )

  if (permissionsLoading) return null
  if (!canGet)
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You do not have the necessary permissions to view this Order.`}
      />
    )
  if (isLoading) return <Status status="progress" title={t`Loading Order...`} />
  if (isError) return <Status status="error" title={error?.message ?? t`Failed to Load Order`} />
  if (!order) return <Status status="empty" title={t`Order Not Found`} />

  const subStatus = order.sub_status ? (
    <>
      <StatusLabel value={order.sub_status} />
      {order.sub_status_message && `: ${order.sub_status_message}`}
    </>
  ) : (
    "- -"
  )

  const generatedSecretId = order.secret_ref ? uuidFromRef(order.secret_ref) : null
  const generatedSecretName = typeof order.meta?.name === "string" ? order.meta.name : null

  const detailItems: DetailListItem[] = [
    { label: t`ID`, value: <ClipboardText text={orderId} /> },
    { label: t`Status`, value: <StatusLabel value={order.status} /> },
    { label: t`Reference`, value: <ClipboardText text={order.order_ref} /> },
    { label: t`Type`, value: order.type },
    { label: t`Sub Status`, value: subStatus },
    {
      label: t`Secret`,
      value: generatedSecretId ? (
        <Link
          state={{ crosslink: true }}
          to="/projects/$projectId/authorization/key-manager/secrets/$secretId"
          params={{ projectId, secretId: generatedSecretId }}
          className="text-theme-link hover:text-theme-default"
        >
          {generatedSecretName ?? generatedSecretId}
        </Link>
      ) : (
        "- -"
      ),
    },
    { label: t`Created`, value: new Date(order.created).toLocaleString() },
    { label: t`Updated`, value: new Date(order.updated).toLocaleString() },
    { label: t`Creator ID`, value: order.creator_id ?? "- -" },
  ]

  const metaItems: DetailListItem[] = Object.entries(order.meta ?? {}).map(([key, value]) => ({
    id: key,
    label: key,
    value: value == null || value === "" ? "- -" : String(value),
  }))

  const goToList = () =>
    void navigate({ to: "/projects/$projectId/authorization/key-manager/orders", params: { projectId } })

  return (
    <>
      <ContentHeader
        title={typeof order.meta?.name === "string" ? order.meta.name : orderId}
        projectId={projectId}
        actions={
          canDelete ? (
            <PopupMenu>
              <PopupMenuToggle as="div">
                <Button icon="moreVert" title={t`Order actions`} aria-label={t`Order actions`} />
              </PopupMenuToggle>
              <PopupMenuOptions>
                <PopupMenuItem label={t`Delete Order`} onClick={() => setShowDelete(true)} />
              </PopupMenuOptions>
            </PopupMenu>
          ) : undefined
        }
      />

      <Stack direction="vertical" gap="6" className="mt-6">
        <Stack direction="vertical" gap="2">
          <h2>{t`General Order Data`}</h2>
          <TwoColumnDescriptionList items={detailItems} />
        </Stack>

        {metaItems.length > 0 && (
          <Stack direction="vertical" gap="2">
            <h2>{t`Metadata`}</h2>
            <TwoColumnDescriptionList items={metaItems} />
          </Stack>
        )}
      </Stack>

      {showDelete && (
        <DeleteOrderModal
          projectId={projectId}
          order={order}
          onClose={() => setShowDelete(false)}
          onDeleted={goToList}
        />
      )}
    </>
  )
}
