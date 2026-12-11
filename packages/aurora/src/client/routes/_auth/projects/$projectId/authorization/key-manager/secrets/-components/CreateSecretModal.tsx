import { useState } from "react"
import { z } from "zod"
import { useForm, useStore } from "@tanstack/react-form"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Modal,
  Form,
  FormSection,
  FormRow,
  TextInput,
  Textarea,
  Select,
  SelectOption,
  DateTimePicker,
  Message,
  Stack,
  Button,
  toast,
} from "@cloudoperators/juno-ui-components"
import { getSecretCreatedToast } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/KeyManagerToastNotifications"

// Barbican secret types. Order mirrors the old keymanagerng plugin (alphabetical).
const SECRET_TYPES = ["certificate", "opaque", "passphrase", "private", "public", "symmetric"] as const

// Content types that must be base64-encoded.
const BASE64_CONTENT_TYPES = ["application/pkcs8", "application/octet-stream", "application/pkix-cert"]

// Allowed payload content types per secret type (mirrors Barbican + the old plugin).
const CONTENT_TYPES_BY_SECRET_TYPE: Record<string, string[]> = {
  symmetric: ["application/octet-stream"],
  public: ["text/plain", "application/octet-stream"],
  private: ["text/plain", "application/octet-stream"],
  passphrase: ["text/plain", "text/plain;charset=utf-8"],
  certificate: ["text/plain", "application/pkcs8", "application/pkix-cert"],
  opaque: ["text/plain", "application/octet-stream"],
}

export function CreateSecretModal({
  projectId,
  onClose,
  onSuccess,
}: {
  projectId: string
  onClose: () => void
  onSuccess: () => void
}) {
  const { t } = useLingui()
  const utils = trpcReact.useUtils()
  const [showTypeHelp, setShowTypeHelp] = useState(false)

  const createMutation = trpcReact.keyManager.createSecret.useMutation({
    onSuccess: (_data, variables) => {
      const { message, ...options } = getSecretCreatedToast(variables.name)
      toast.success(message, options)
      void utils.keyManager.listSecrets.invalidate()
      onSuccess()
      onClose()
    },
  })

  const schema = z.object({
    name: z
      .string()
      .refine((v) => v.trim().length > 0, t`Name is required`)
      .refine((v) => v.length <= 255, t`Name must be at most 255 characters`),
    secret_type: z.string().min(1, t`Secret type is required`),
    payload: z
      .string()
      .refine((v) => v.trim().length > 0, t`Payload is required`)
      .refine((v) => v.length <= 10000, t`Payload must be at most 10,000 bytes`),
    payload_content_type: z.string().min(1, t`Payload content type is required`),
    expiration: z.string().refine((v) => !v || new Date(v) > new Date(), t`Expiration must be in the future`),
    algorithm: z.string().refine((v) => v.length <= 255, t`Algorithm must be at most 255 characters`),
    mode: z.string().refine((v) => v.length <= 255, t`Mode must be at most 255 characters`),
    bitLength: z
      .string()
      .refine((v) => !v || (!isNaN(Number(v)) && Number(v) >= 1), t`Bit length must be a positive integer`),
  })

  const form = useForm({
    defaultValues: {
      name: "",
      secret_type: "",
      payload: "",
      payload_content_type: "",
      expiration: "",
      algorithm: "",
      mode: "",
      bitLength: "",
    },
    validators: { onMount: schema, onChange: schema, onSubmit: schema },
    onSubmit: async ({ value }) => {
      const needsBase64 = BASE64_CONTENT_TYPES.includes(value.payload_content_type)
      const parsedBitLength = value.bitLength ? Number(value.bitLength) : undefined
      createMutation.mutate({
        project_id: projectId,
        name: value.name.trim(),
        secret_type: value.secret_type,
        payload: value.payload,
        payload_content_type: value.payload_content_type,
        payload_content_encoding: needsBase64 ? "base64" : undefined,
        expiration: value.expiration || undefined,
        bit_length: parsedBitLength && parsedBitLength > 0 ? parsedBitLength : undefined,
        algorithm: value.algorithm.trim() || undefined,
        mode: value.mode.trim() || undefined,
      })
    },
  })

  const canSubmit = useStore(form.store, (state) => state.canSubmit)
  const secretTypeValue = useStore(form.store, (state) => state.values.secret_type)
  const payloadContentTypeValue = useStore(form.store, (state) => state.values.payload_content_type)
  const contentTypeOptions = secretTypeValue ? (CONTENT_TYPES_BY_SECRET_TYPE[secretTypeValue] ?? []) : []
  const needsBase64 = BASE64_CONTENT_TYPES.includes(payloadContentTypeValue)

  return (
    <Modal
      open
      size="large"
      title={t`Create Secret`}
      onCancel={onClose}
      onConfirm={form.handleSubmit}
      confirmButtonLabel={t`Create`}
      cancelButtonLabel={t`Cancel`}
      disableConfirmButton={createMutation.isPending || !canSubmit}
      disableCancelButton={createMutation.isPending}
      disableCloseButton={createMutation.isPending}
    >
      <Form
        onSubmit={(e) => {
          e.preventDefault()
          void form.handleSubmit()
        }}
      >
        {createMutation.error && (
          <FormRow>
            <Message variant="error" text={createMutation.error.message} />
          </FormRow>
        )}
        <FormSection>
          <FormRow>
            <form.Field
              name="name"
              children={(field) => {
                const nameLength = field.state.value.length
                return (
                  <TextInput
                    id="name"
                    label={t`Name`}
                    required
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    errortext={
                      field.state.meta.isTouched
                        ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                        : undefined
                    }
                    helptext={t`${nameLength}/255 characters`}
                    disabled={createMutation.isPending}
                    autoFocus
                  />
                )
              }}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="expiration"
              children={(field) => (
                <DateTimePicker
                  id="expiration"
                  label={t`Expiration`}
                  enableTime
                  minDate="today"
                  value={field.state.value || undefined}
                  onChange={(dates) => {
                    const picked = dates?.[0]
                    field.handleChange(picked ? picked.toISOString() : "")
                  }}
                  onBlur={field.handleBlur}
                  invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                  errortext={
                    field.state.meta.isTouched
                      ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                      : undefined
                  }
                  helptext={t`Optional. If set, the secret will not be available after this UTC timestamp.`}
                  disabled={createMutation.isPending}
                />
              )}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="bitLength"
              children={(field) => (
                <TextInput
                  id="bit-length"
                  type="number"
                  label={t`Bit Length`}
                  value={field.state.value}
                  min={1}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                  invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                  errortext={
                    field.state.meta.isTouched
                      ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                      : undefined
                  }
                  helptext={t`Metadata for informational purposes. Value must be greater than zero.`}
                  disabled={createMutation.isPending}
                />
              )}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="algorithm"
              children={(field) => {
                const algorithmLength = field.state.value.length
                return (
                  <TextInput
                    id="algorithm"
                    label={t`Algorithm`}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    errortext={
                      field.state.meta.isTouched
                        ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                        : undefined
                    }
                    helptext={t`${algorithmLength}/255 characters. Metadata for informational purposes.`}
                    disabled={createMutation.isPending}
                  />
                )
              }}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="mode"
              children={(field) => {
                const modeLength = field.state.value.length
                return (
                  <TextInput
                    id="mode"
                    label={t`Mode`}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    errortext={
                      field.state.meta.isTouched
                        ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                        : undefined
                    }
                    helptext={t`${modeLength}/255 characters. Metadata for informational purposes.`}
                    disabled={createMutation.isPending}
                  />
                )
              }}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="secret_type"
              children={(field) => (
                <Select
                  id="secret-type"
                  label={t`Type`}
                  required
                  value={field.state.value}
                  placeholder={t`Select...`}
                  onChange={(v) => {
                    field.handleChange(typeof v === "string" ? v : "")
                    // Content type options depend on the secret type — reset the selection.
                    form.setFieldValue("payload_content_type", "")
                  }}
                  onBlur={field.handleBlur}
                  invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                  errortext={
                    field.state.meta.isTouched
                      ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                      : undefined
                  }
                  disabled={createMutation.isPending}
                >
                  {SECRET_TYPES.map((type) => (
                    <SelectOption key={type} value={type} label={type} />
                  ))}
                </Select>
              )}
            />
          </FormRow>
          <FormRow>
            <SecretTypeHelp show={showTypeHelp} onToggle={setShowTypeHelp} />
          </FormRow>
          <FormRow>
            <form.Field
              name="payload"
              children={(field) => {
                const payloadLength = field.state.value.length
                return (
                  <Textarea
                    id="payload"
                    label={t`Payload`}
                    required
                    rows={6}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    errortext={
                      field.state.meta.isTouched
                        ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                        : undefined
                    }
                    helptext={t`${payloadLength}/10,000 bytes. The secret's data to be stored.`}
                    disabled={createMutation.isPending}
                  />
                )
              }}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="payload_content_type"
              children={(field) => (
                <Select
                  id="payload-content-type"
                  label={t`Payload Content Type`}
                  required
                  value={field.state.value}
                  placeholder={secretTypeValue ? t`Select...` : t`Select a secret type first`}
                  disabled={!secretTypeValue || createMutation.isPending}
                  onChange={(v) => field.handleChange(typeof v === "string" ? v : "")}
                  onBlur={field.handleBlur}
                  invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                  errortext={
                    field.state.meta.isTouched
                      ? field.state.meta.errors.map((e) => (typeof e === "string" ? e : e?.message)).join(", ")
                      : undefined
                  }
                >
                  {contentTypeOptions.map((ct) => (
                    <SelectOption key={ct} value={ct} label={ct} />
                  ))}
                </Select>
              )}
            />
          </FormRow>
          {needsBase64 && (
            <>
              <FormRow>
                <Message variant="info" text={t`Encode the payload according to the content encoding below.`} />
              </FormRow>
              <FormRow>
                <TextInput
                  id="payload-content-encoding"
                  label={t`Payload Content Encoding`}
                  value="base64"
                  disabled
                  helptext={t`The encoding used for the payload. Currently only base64 is supported.`}
                />
              </FormRow>
            </>
          )}
        </FormSection>
      </Form>
    </Modal>
  )
}

function SecretTypeHelp({ show, onToggle }: { show: boolean; onToggle: (value: boolean) => void }) {
  const { t } = useLingui()
  return (
    <Stack direction="vertical" gap="1" className="text-theme-light text-sm">
      {show && (
        <>
          <p>{t`certificate — Used for storing cryptographic certificates such as X.509 certificates`}</p>
          <p>{t`opaque — Used for backwards compatibility with previous versions of the API without typed secrets`}</p>
          <p>{t`passphrase — Used for storing plain text passphrases`}</p>
          <p>{t`private — Used for storing the private key of an asymmetric keypair`}</p>
          <p>{t`public — Used for storing the public key of an asymmetric keypair`}</p>
          <p>{t`symmetric — Used for storing byte arrays such as keys suitable for symmetric encryption`}</p>
        </>
      )}
      <Button
        variant="subdued"
        size="small"
        icon={show ? "chevronLeft" : "chevronRight"}
        onClick={() => onToggle(!show)}
        label={show ? t`Hide info about secret types` : t`Show more info about secret types`}
        className="self-start !px-0"
      />
    </Stack>
  )
}
