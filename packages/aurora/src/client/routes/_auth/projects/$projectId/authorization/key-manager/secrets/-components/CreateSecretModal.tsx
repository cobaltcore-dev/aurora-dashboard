import { useState } from "react"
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

interface SecretValidation {
  name?: string
  secret_type?: string
  payload?: string
  payload_content_type?: string
  expiration?: string
  algorithm?: string
  mode?: string
  bit_length?: string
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
  const [name, setName] = useState("")
  const [secretType, setSecretType] = useState("")
  const [payload, setPayload] = useState("")
  const [payloadContentType, setPayloadContentType] = useState("")
  const [expiration, setExpiration] = useState("")
  const [bitLength, setBitLength] = useState("")
  const [algorithm, setAlgorithm] = useState("")
  const [mode, setMode] = useState("")
  const [showTypeHelp, setShowTypeHelp] = useState(false)
  const [validation, setValidation] = useState<SecretValidation>({})

  const createMutation = trpcReact.keyManager.createSecret.useMutation({
    onSuccess: () => {
      const { message, ...options } = getSecretCreatedToast(name.trim())
      toast.success(message, options)
      void utils.keyManager.listSecrets.invalidate()
      onSuccess()
      onClose()
    },
  })

  const contentTypeOptions = secretType ? (CONTENT_TYPES_BY_SECRET_TYPE[secretType] ?? []) : []
  const needsBase64 = BASE64_CONTENT_TYPES.includes(payloadContentType)

  // Live counters for field helptext, extracted so each i18n message interpolates a plain
  // variable rather than an object.property (lingui/no-expression-in-message).
  const nameLength = name.length
  const algorithmLength = algorithm.length
  const modeLength = mode.length
  const payloadLength = payload.length

  const handleSecretTypeChange = (value: string) => {
    setSecretType(value)
    // Content type options depend on the secret type — reset the selection.
    setPayloadContentType("")
    setValidation((prev) => ({ ...prev, secret_type: undefined }))
  }

  // Per-field validator reused on blur and on submit (mirrors the Security Group create modal).
  const validateField = (field: keyof SecretValidation): string | undefined => {
    switch (field) {
      case "name":
        if (!name.trim()) return t`Name is required`
        if (name.length > 255) return t`Name must be at most 255 characters`
        return undefined
      case "secret_type":
        return secretType ? undefined : t`Secret type is required`
      case "payload":
        if (!payload.trim()) return t`Payload is required`
        if (payload.length > 10000) return t`Payload must be at most 10,000 bytes`
        return undefined
      case "payload_content_type":
        return payloadContentType ? undefined : t`Payload content type is required`
      case "expiration":
        return expiration && new Date(expiration) <= new Date() ? t`Expiration must be in the future` : undefined
      case "algorithm":
        if (algorithm.length > 255) return t`Algorithm must be at most 255 characters`
        return undefined
      case "mode":
        if (mode.length > 255) return t`Mode must be at most 255 characters`
        return undefined
      case "bit_length":
        if (bitLength && (isNaN(Number(bitLength)) || Number(bitLength) < 1))
          return t`Bit length must be a positive integer`
        return undefined
      default:
        return undefined
    }
  }

  const handleBlur = (field: keyof SecretValidation) => {
    setValidation((prev) => ({ ...prev, [field]: validateField(field) }))
  }

  const clearError = (field: keyof SecretValidation) => {
    setValidation((prev) => ({ ...prev, [field]: undefined }))
  }

  const validate = (): SecretValidation => {
    const errors: SecretValidation = {}
    for (const field of [
      "name",
      "secret_type",
      "payload",
      "payload_content_type",
      "expiration",
      "algorithm",
      "mode",
      "bit_length",
    ] as const) {
      const error = validateField(field)
      if (error) errors[field] = error
    }
    return errors
  }

  const handleConfirm = () => {
    const errors = validate()
    setValidation(errors)
    if (Object.keys(errors).length > 0) return
    const parsedBitLength = bitLength ? Number(bitLength) : undefined
    createMutation.mutate({
      project_id: projectId,
      name: name.trim(),
      secret_type: secretType,
      payload: payload,
      payload_content_type: payloadContentType,
      payload_content_encoding: needsBase64 ? "base64" : undefined,
      expiration: expiration || undefined,
      bit_length: parsedBitLength && parsedBitLength > 0 ? parsedBitLength : undefined,
      algorithm: algorithm.trim() || undefined,
      mode: mode.trim() || undefined,
    })
  }

  return (
    <Modal
      open
      size="large"
      title={t`Create Secret`}
      onCancel={onClose}
      onConfirm={handleConfirm}
      confirmButtonLabel={t`Create`}
      cancelButtonLabel={t`Cancel`}
      disableConfirmButton={createMutation.isPending || Object.values(validation).some(Boolean)}
      disableCancelButton={createMutation.isPending}
      disableCloseButton={createMutation.isPending}
    >
      <Form
        onSubmit={(e) => {
          e.preventDefault()
        }}
      >
        {createMutation.error && (
          <FormRow>
            <Message variant="error" text={createMutation.error.message} />
          </FormRow>
        )}
        <FormSection>
          <FormRow>
            <TextInput
              id="name"
              label={t`Name`}
              required
              value={name}
              onChange={(e) => {
                const val = e.target.value
                setName(val)
                if (val.length > 255)
                  setValidation((prev) => ({ ...prev, name: t`Name must be at most 255 characters` }))
                else clearError("name")
              }}
              onBlur={() => handleBlur("name")}
              invalid={Boolean(validation.name)}
              errortext={validation.name}
              helptext={t`${nameLength}/255 characters`}
            />
          </FormRow>
          <FormRow>
            <DateTimePicker
              id="expiration"
              label={t`Expiration`}
              enableTime
              minDate="today"
              value={expiration || undefined}
              onChange={(dates) => {
                const picked = dates?.[0]
                setExpiration(picked ? picked.toISOString() : "")
                clearError("expiration")
              }}
              onBlur={() => handleBlur("expiration")}
              invalid={Boolean(validation.expiration)}
              errortext={validation.expiration}
              helptext={t`Optional. If set, the secret will not be available after this UTC timestamp.`}
            />
          </FormRow>
          <FormRow>
            <TextInput
              id="bit-length"
              type="number"
              label={t`Bit Length`}
              value={bitLength}
              min={1}
              onChange={(e) => {
                const val = e.target.value
                setBitLength(val)
                if (val && (isNaN(Number(val)) || Number(val) < 1))
                  setValidation((prev) => ({ ...prev, bit_length: t`Bit length must be a positive integer` }))
                else setValidation((prev) => ({ ...prev, bit_length: undefined }))
              }}
              onBlur={() => handleBlur("bit_length")}
              invalid={Boolean(validation.bit_length)}
              errortext={validation.bit_length}
              helptext={t`Metadata for informational purposes. Value must be greater than zero.`}
            />
          </FormRow>
          <FormRow>
            <TextInput
              id="algorithm"
              label={t`Algorithm`}
              value={algorithm}
              onChange={(e) => {
                const val = e.target.value
                setAlgorithm(val)
                if (val.length > 255)
                  setValidation((prev) => ({ ...prev, algorithm: t`Algorithm must be at most 255 characters` }))
                else clearError("algorithm")
              }}
              onBlur={() => handleBlur("algorithm")}
              invalid={Boolean(validation.algorithm)}
              errortext={validation.algorithm}
              helptext={t`${algorithmLength}/255 characters. Metadata for informational purposes.`}
            />
          </FormRow>
          <FormRow>
            <TextInput
              id="mode"
              label={t`Mode`}
              value={mode}
              onChange={(e) => {
                const val = e.target.value
                setMode(val)
                if (val.length > 255)
                  setValidation((prev) => ({ ...prev, mode: t`Mode must be at most 255 characters` }))
                else clearError("mode")
              }}
              onBlur={() => handleBlur("mode")}
              invalid={Boolean(validation.mode)}
              errortext={validation.mode}
              helptext={t`${modeLength}/255 characters. Metadata for informational purposes.`}
            />
          </FormRow>
          <FormRow>
            <Select
              id="secret-type"
              label={t`Type`}
              required
              value={secretType}
              placeholder={t`Select...`}
              onChange={(v) => handleSecretTypeChange(typeof v === "string" ? v : "")}
              invalid={Boolean(validation.secret_type)}
              errortext={validation.secret_type}
            >
              {SECRET_TYPES.map((type) => (
                <SelectOption key={type} value={type} label={type} />
              ))}
            </Select>
          </FormRow>
          <FormRow>
            <SecretTypeHelp show={showTypeHelp} onToggle={setShowTypeHelp} />
          </FormRow>
          <FormRow>
            <Textarea
              id="payload"
              label={t`Payload`}
              required
              rows={6}
              value={payload}
              onChange={(e) => {
                const val = e.target.value
                setPayload(val)
                if (val.length > 10000)
                  setValidation((prev) => ({ ...prev, payload: t`Payload must be at most 10,000 bytes` }))
                else clearError("payload")
              }}
              onBlur={() => handleBlur("payload")}
              invalid={Boolean(validation.payload)}
              errortext={validation.payload}
              helptext={t`${payloadLength}/10,000 bytes. The secret's data to be stored.`}
            />
          </FormRow>
          <FormRow>
            <Select
              id="payload-content-type"
              label={t`Payload Content Type`}
              required
              value={payloadContentType}
              placeholder={secretType ? t`Select...` : t`Select a secret type first`}
              disabled={!secretType}
              onChange={(v) => {
                setPayloadContentType(typeof v === "string" ? v : "")
                setValidation((prev) => ({ ...prev, payload_content_type: undefined }))
              }}
              invalid={Boolean(validation.payload_content_type)}
              errortext={validation.payload_content_type}
            >
              {contentTypeOptions.map((ct) => (
                <SelectOption key={ct} value={ct} label={ct} />
              ))}
            </Select>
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
