import { Fragment } from "react"
import { useLingui } from "@lingui/react/macro"
import { Stack, DescriptionList, DescriptionTerm, DescriptionDefinition } from "@cloudoperators/juno-ui-components"
import type { Keypair } from "@/server/Compute/types/keypair"
import ClipboardText from "@/client/components/ClipboardText"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"

interface KeypairDetailsViewProps {
  keypair: Keypair
}

export const KeypairDetailsView = ({ keypair }: KeypairDetailsViewProps) => {
  const { t } = useLingui()

  const items = [
    { id: "name", label: t`Name`, value: keypair.name },
    { id: "type", label: t`Type`, value: keypair.type ?? EMPTY_VALUE },
    {
      id: "fingerprint",
      label: t`Fingerprint`,
      value: keypair.fingerprint ? (
        <ClipboardText text={keypair.fingerprint} iconVisible="always" selectable />
      ) : (
        EMPTY_VALUE
      ),
    },
    {
      id: "public_key",
      label: t`Public Key`,
      value: keypair.public_key ? (
        <Stack direction="vertical" gap="1">
          <ClipboardText text={keypair.public_key} iconOnly iconVisible="always" />
          <pre className="overflow-auto rounded p-3 font-mono text-xs break-all whitespace-pre-wrap">
            {keypair.public_key}
          </pre>
        </Stack>
      ) : (
        EMPTY_VALUE
      ),
    },
    {
      id: "user_id",
      label: t`User ID`,
      value: keypair.user_id ? <ClipboardText text={keypair.user_id} iconVisible="always" selectable /> : EMPTY_VALUE,
    },
    {
      id: "created_at",
      label: t`Created At`,
      value: keypair.created_at ? new Date(keypair.created_at).toLocaleString() : EMPTY_VALUE,
    },
  ]

  return (
    <Stack direction="vertical" gap="6">
      <DescriptionList alignTerms="right">
        {items.map(({ id, label, value }) => (
          <Fragment key={id}>
            <DescriptionTerm>{label}</DescriptionTerm>
            <DescriptionDefinition>{value}</DescriptionDefinition>
          </Fragment>
        ))}
      </DescriptionList>
    </Stack>
  )
}
