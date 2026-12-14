import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useForm, useStore } from "@tanstack/react-form"
import { useLingui } from "@lingui/react/macro"
import { trpcReact } from "@/client/trpcClient"
import {
  Modal,
  Form,
  FormSection,
  FormRow,
  TextInput,
  Select,
  SelectOption,
  DateTimePicker,
  Message,
  toast,
} from "@cloudoperators/juno-ui-components"
import { getOrderCreatedToast } from "@/client/routes/_auth/projects/$projectId/authorization/key-manager/-components/KeyManagerToastNotifications"

type OrderType = "key" | "asymmetric"
const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: "key", label: "Key" },
  { value: "asymmetric", label: "Asymmetric" },
]

const ALGORITHMS = [
  { value: "aes", label: "AES" },
  { value: "rsa", label: "RSA" },
  { value: "des", label: "DES" },
  { value: "3des", label: "3DES" },
  { value: "hmac", label: "HMAC" },
]

const AES_MODES = [
  { value: "cbc", label: "CBC" },
  { value: "gcm", label: "GCM" },
  { value: "ctr", label: "CTR" },
]

const ORDER_PAYLOAD_CONTENT_TYPES = [
  { value: "application/octet-stream", label: "application/octet-stream" },
  { value: "text/plain", label: "text/plain" },
]

// Bit-length presets per algorithm. Algorithms without a preset fall back to free numeric input.
const BIT_LENGTHS_BY_ALGORITHM: Record<string, number[]> = {
  aes: [128, 192, 256],
  rsa: [1024, 2048, 4096],
  des: [64],
  "3des": [128, 192],
  hmac: [128, 256, 512],
}

// The option pre-selected when an algorithm is chosen.
const DEFAULT_BIT_LENGTH: Record<string, number> = {
  aes: 256,
  rsa: 1024,
  des: 64,
  "3des": 192,
  hmac: 256,
}

const defaultBitLengthFor = (algorithm: string): string => {
  const preferred = DEFAULT_BIT_LENGTH[algorithm]
  if (preferred != null) return String(preferred)
  const presets = BIT_LENGTHS_BY_ALGORITHM[algorithm]
  return presets && presets.length > 0 ? String(presets[0]) : ""
}

export function CreateOrderModal({
  projectId,
  onClose,
  onSuccess,
}: {
  projectId: string
  onClose: () => void
  onSuccess: () => void
}) {
  const { t } = useLingui()
  const queryClient = useQueryClient()
  const utils = trpcReact.useUtils()
  const [orderType, setOrderType] = useState<OrderType>("key")
  const [mode, setMode] = useState("cbc")
  const [payloadContentType, setPayloadContentType] = useState("application/octet-stream")

  const createMutation = trpcReact.keyManager.createOrder.useMutation({
    onSuccess: (_data, variables) => {
      const submittedName = typeof variables.meta?.name === "string" ? variables.meta.name : undefined
      const { message, ...options } = getOrderCreatedToast(submittedName)
      toast.success(message, options)
      void utils.keyManager.listOrders.invalidate()
      void queryClient.invalidateQueries({ queryKey: ["km-all-orders", projectId] })
      onSuccess()
      onClose()
    },
  })

  const form = useForm({
    defaultValues: {
      name: "",
      algorithm: "aes",
      bitLength: "256",
      expiration: "",
    },
    onSubmit: async ({ value }) => {
      const trimmedName = value.name.trim()
      const trimmedContentType = payloadContentType.trim()
      createMutation.mutate({
        project_id: projectId,
        type: orderType,
        // Barbican uses meta.name to name the secret this order generates; omit it when blank.
        meta: {
          ...(trimmedName ? { name: trimmedName } : {}),
          algorithm: value.algorithm,
          bit_length: parseInt(value.bitLength, 10),
          ...(value.algorithm === "aes" ? { mode } : {}),
          ...(orderType !== "asymmetric" && trimmedContentType ? { payload_content_type: trimmedContentType } : {}),
          ...(value.expiration ? { expiration: value.expiration } : {}),
        },
      })
    },
  })

  const canSubmit = useStore(form.store, (state) => state.canSubmit)
  const algorithm = useStore(form.store, (state) => state.values.algorithm)

  const bitLengthPresets = BIT_LENGTHS_BY_ALGORITHM[algorithm]

  return (
    <Modal
      open
      size="large"
      title={t`Create Order`}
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
              validators={{
                onChange: ({ value }) => (value.length > 255 ? t`Name must be at most 255 characters` : undefined),
              }}
              children={(field) => {
                const nameLength = field.state.value.length
                return (
                  <TextInput
                    id="name"
                    label={t`Name`}
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.errors.length > 0}
                    errortext={field.state.meta.errors.filter(Boolean).join(", ")}
                    helptext={t`${nameLength}/255 characters. Names the secret this order generates.`}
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
              validators={{
                onChange: ({ value }) =>
                  value && new Date(value) <= new Date() ? t`Expiration date must be in the future.` : undefined,
              }}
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
                  invalid={field.state.meta.errors.length > 0}
                  errortext={field.state.meta.errors.filter(Boolean).join(", ")}
                  helptext={t`Optional. If set, the generated secret will not be available after this UTC timestamp.`}
                  disabled={createMutation.isPending}
                />
              )}
            />
          </FormRow>
          <FormRow>
            <Select
              id="order-type"
              label={t`Type`}
              required
              value={orderType}
              onChange={(v) => setOrderType((typeof v === "string" ? v : "key") as OrderType)}
              disabled={createMutation.isPending}
            >
              {ORDER_TYPES.map((orderTypeOption) => (
                <SelectOption key={orderTypeOption.value} value={orderTypeOption.value} label={orderTypeOption.label} />
              ))}
            </Select>
          </FormRow>
          <FormRow>
            <form.Field
              name="algorithm"
              children={(field) => (
                <Select
                  id="algorithm"
                  label={t`Algorithm`}
                  required
                  value={field.state.value}
                  onChange={(v) => {
                    const val = typeof v === "string" ? v : ""
                    field.handleChange(val)
                    // Bit-length options depend on the algorithm — reset to that algorithm's
                    // default so it re-validates against the newly selected algorithm.
                    form.setFieldValue("bitLength", defaultBitLengthFor(val))
                  }}
                  disabled={createMutation.isPending}
                >
                  {ALGORITHMS.map((a) => (
                    <SelectOption key={a.value} value={a.value} label={a.label} />
                  ))}
                </Select>
              )}
            />
          </FormRow>
          <FormRow>
            <form.Field
              name="bitLength"
              validators={{
                onChangeListenTo: ["algorithm"],
                onChange: ({ value, fieldApi }) => {
                  const algo = fieldApi.form.getFieldValue("algorithm")
                  const parsed = parseInt(value, 10)
                  if (!value || !Number.isInteger(parsed) || parsed < 1) return t`Valid bit length is required.`
                  if (algo === "aes" && ![128, 192, 256].includes(parsed)) return t`AES supports 128, 192, or 256 bits.`
                  if (algo === "rsa" && parsed < 1024) return t`RSA requires at least 1024 bits.`
                  return undefined
                },
              }}
              children={(field) =>
                bitLengthPresets ? (
                  <Select
                    id="bit-length"
                    label={t`Bit Length`}
                    required
                    value={field.state.value}
                    onChange={(v) => field.handleChange(typeof v === "string" ? v : "")}
                    invalid={field.state.meta.errors.length > 0}
                    errortext={field.state.meta.errors.filter(Boolean).join(", ")}
                    disabled={createMutation.isPending}
                  >
                    {bitLengthPresets.map((b) => (
                      <SelectOption key={b} value={String(b)} label={t`${b} bits`} />
                    ))}
                  </Select>
                ) : (
                  <TextInput
                    id="bit-length"
                    type="number"
                    label={t`Bit Length`}
                    required
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    invalid={field.state.meta.errors.length > 0}
                    errortext={field.state.meta.errors.filter(Boolean).join(", ")}
                    disabled={createMutation.isPending}
                  />
                )
              }
            />
          </FormRow>
          {algorithm === "aes" && orderType !== "asymmetric" && (
            <FormRow>
              <Select
                id="mode"
                label={t`Mode`}
                value={mode}
                onChange={(v) => setMode(typeof v === "string" ? v : "")}
                disabled={createMutation.isPending}
              >
                {AES_MODES.map((m) => (
                  <SelectOption key={m.value} value={m.value} label={m.label} />
                ))}
              </Select>
            </FormRow>
          )}
          {orderType !== "asymmetric" && (
            <FormRow>
              <Select
                id="payload-content-type"
                label={t`Payload Content Type`}
                value={payloadContentType}
                onChange={(v) => setPayloadContentType(typeof v === "string" ? v : "application/octet-stream")}
                disabled={createMutation.isPending}
              >
                {ORDER_PAYLOAD_CONTENT_TYPES.map((ct) => (
                  <SelectOption key={ct.value} value={ct.value} label={ct.label} />
                ))}
              </Select>
            </FormRow>
          )}
        </FormSection>
      </Form>
    </Modal>
  )
}
