import { useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import {
  Button,
  Status,
  Message,
  Stack,
  SecretText,
  PopupMenu,
  PopupMenuToggle,
  PopupMenuItem,
  PopupMenuOptions,
} from "@cloudoperators/juno-ui-components"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { TwoColumnDescriptionList, type DetailListItem } from "@/client/components/TwoColumnDescriptionList"
import ClipboardText from "@/client/components/ClipboardText"
import { useKeyManagerPermissions } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/useKeyManagerPermissions"
import { StatusLabel } from "@/client/components/StatusLabel"
import { DeleteSecretModal } from "./DeleteSecretModal"

interface SecretDetailsViewProps {
  projectId: string
  secretId: string
}

export function SecretDetailsView({ projectId, secretId }: SecretDetailsViewProps) {
  const { t } = useLingui()
  const navigate = useNavigate()
  const [showPayload, setShowPayload] = useState(false)
  const [showDelete, setShowDelete] = useState(false)

  // Payload exposes the raw secret material; fail-closed until the dedicated permission resolves.
  const { permissions, isLoading: permissionsLoading } = useKeyManagerPermissions(projectId, [
    "key-manager:secrets:get",
    "key-manager:secrets:payload",
    "key-manager:secrets:delete",
  ])
  const canGet = permissions["key-manager:secrets:get"]
  const canRevealPayload = permissions["key-manager:secrets:payload"]
  const canDelete = permissions["key-manager:secrets:delete"]

  const {
    data: secret,
    isLoading,
    isError,
    error,
  } = trpcReact.keyManager.getSecret.useQuery(
    {
      project_id: projectId,
      secretId,
    },
    { enabled: canGet }
  )

  const {
    data: payloadData,
    isFetching: payloadFetching,
    isError: payloadError,
    refetch: fetchPayload,
  } = trpcReact.keyManager.getSecretPayload.useQuery(
    // Pass the secret's own content-type so the server can send the matching Accept header.
    // secret may not be loaded yet (undefined); the query is disabled until the user clicks Reveal.
    { project_id: projectId, secretId, payloadContentType: secret?.content_types?.default ?? undefined },
    { enabled: false }
  )

  if (permissionsLoading) return null
  if (!canGet)
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You do not have the necessary permissions to view this Secret.`}
      />
    )
  if (isLoading) return <Status status="progress" title={t`Loading Secret...`} />
  if (isError) return <Status status="error" title={error?.message ?? t`Failed to Load Secret`} />
  if (!secret) return <Status status="empty" title={t`Secret Not Found`} />

  const handleRevealPayload = async () => {
    if (!canRevealPayload) return
    await fetchPayload()
    setShowPayload(true)
  }

  const handleDownload = () => {
    if (!payloadData) return
    const contentType = payloadData.contentType
    const isBase64 = payloadData.encoding === "base64"
    let blobPart: BlobPart
    if (isBase64) {
      const binary = atob(payloadData.payload)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      blobPart = bytes
    } else {
      blobPart = payloadData.payload
    }
    const ext =
      contentType === "text/plain"
        ? "txt"
        : contentType === "application/x-pem-file" || contentType === "application/pkix-cert"
          ? "pem"
          : "bin"
    const blob = new Blob([blobPart], { type: contentType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${secretId}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const contentTypes = secret.content_types
    ? Object.entries(secret.content_types)
        .map(([k, v]) => `${k}: ${v}`)
        .join(", ")
    : "- -"

  const detailItems: DetailListItem[] = [
    { label: t`Name`, value: secret.name ?? "- -" },
    { label: t`ID`, value: <ClipboardText text={secretId} /> },
    { label: t`Status`, value: <StatusLabel value={secret.status} /> },
    { label: t`Reference`, value: <ClipboardText text={secret.secret_ref} /> },
    { label: t`Secret Type`, value: secret.secret_type },
    { label: t`Algorithm`, value: secret.algorithm ?? "- -" },
    { label: t`Bit Length`, value: secret.bit_length ?? "- -" },
    { label: t`Mode`, value: secret.mode ?? "- -" },
    { label: t`Payload Content Type`, value: contentTypes },
    { label: t`Expiration`, value: secret.expiration ? new Date(secret.expiration).toLocaleString() : t`Never` },
    { label: t`Created`, value: new Date(secret.created).toLocaleString() },
    { label: t`Updated`, value: new Date(secret.updated).toLocaleString() },
    { label: t`Creator ID`, value: secret.creator_id ?? "- -" },
  ]

  const goToList = () =>
    void navigate({ to: "/projects/$projectId/authorization/key-manager/secrets", params: { projectId } })

  return (
    <>
      <ContentHeader
        title={secret.name ?? secretId}
        projectId={projectId}
        actions={
          canDelete ? (
            <PopupMenu>
              <PopupMenuToggle as="div">
                <Button icon="moreVert" title={t`Secret actions`} aria-label={t`Secret actions`} />
              </PopupMenuToggle>
              <PopupMenuOptions>
                <PopupMenuItem label={t`Delete Secret`} onClick={() => setShowDelete(true)} />
              </PopupMenuOptions>
            </PopupMenu>
          ) : undefined
        }
      />

      <Stack direction="vertical" gap="6" className="mt-6">
        <Stack direction="vertical" gap="2">
          <h2>{t`General Secret Data`}</h2>
          <TwoColumnDescriptionList items={detailItems} />
        </Stack>

        {canRevealPayload && (
          <Stack direction="vertical" gap="2">
            <h2>{t`Payload`}</h2>
            {!showPayload ? (
              <div>
                <Button variant="subdued" onClick={handleRevealPayload} disabled={payloadFetching}>
                  {payloadFetching ? t`Loading Payload...` : t`Reveal Payload`}
                </Button>
              </div>
            ) : payloadError ? (
              <Message variant="error" text={t`Failed to load payload.`} />
            ) : payloadData ? (
              <Stack direction="vertical" gap="2">
                <SecretText
                  value={payloadData.payload}
                  readOnly
                  reveal
                  copy
                  toggle
                  onHide={() => setShowPayload(false)}
                  helptext={
                    payloadData.encoding === "base64"
                      ? `${payloadData.contentType} (base64-encoded)`
                      : payloadData.contentType
                  }
                />
                <div>
                  <Button size="small" variant="subdued" onClick={handleDownload} label={t`Download`} />
                </div>
              </Stack>
            ) : null}
          </Stack>
        )}
      </Stack>

      {showDelete && (
        <DeleteSecretModal
          projectId={projectId}
          secret={secret}
          onClose={() => setShowDelete(false)}
          onDeleted={goToList}
        />
      )}
    </>
  )
}
