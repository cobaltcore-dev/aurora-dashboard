import { useEffect, useRef } from "react"
import { useLingui } from "@lingui/react/macro"
import { Button, InputGroup, Stack, TextInput } from "@cloudoperators/juno-ui-components"
import { EMPTY_VALUE } from "@/client/components/TwoColumnDescriptionList"
import { trpcReact } from "@/client/trpcClient"

const PASSWORD_PLACEHOLDER = "•".repeat(16)

/**
 * A security service's password, concealed until Reveal is clicked.
 *
 * The password is fetched only on Reveal, through a mutation (never a query) so it is not treated as
 * cacheable data. `gcTime: 0` plus `reset()` on Hide and on unmount mean no MutationCache entry outlives
 * the field, and a reply still in flight after Hide or unmount no longer reaches it. No `useQuery` is
 * used, so the query cache never holds it. `type="password"` alone would not protect a fetched value:
 * the value only exists in the DOM while revealed.
 * The reasoning is that of `ManageCredentialsModal` (Ceph EC2 secret keys); the call path differs because
 * guardrails FETCH-1 allows only the `trpcReact` hooks, where that modal uses the vanilla client.
 */
export function SecurityServicePasswordField({
  projectId,
  securityServiceId,
}: {
  projectId: string
  securityServiceId: string
}) {
  const { t } = useLingui()
  const reveal = trpcReact.sharedFileSystem.revealSecurityServicePassword.useMutation({ gcTime: 0 })

  const resetRef = useRef(reveal.reset)
  useEffect(() => {
    resetRef.current = reveal.reset
  })
  useEffect(() => () => resetRef.current(), [])

  const revealed = reveal.isSuccess
  const loading = reveal.isPending
  const failed = reveal.isError

  const handleReveal = () => {
    if (reveal.isPending || reveal.isSuccess) return
    reveal.mutate({ project_id: projectId, securityServiceId })
  }
  const handleHide = () => reveal.reset()

  const password = reveal.data?.password

  if (revealed && !password) {
    return (
      <Stack direction="horizontal" gap="2" alignment="center">
        <span>{EMPTY_VALUE}</span>
        <Button size="small" label={t`Hide`} onClick={handleHide} data-testid="toggle-security-service-password" />
      </Stack>
    )
  }

  return (
    <InputGroup>
      <TextInput
        readOnly
        type={revealed ? "text" : "password"}
        value={revealed && password ? password : PASSWORD_PLACEHOLDER}
        aria-label={t`Password`}
        errortext={failed ? t`The password could not be loaded. Try again.` : undefined}
        className="font-mono text-sm"
        data-testid="security-service-password"
      />
      <Button
        size="small"
        label={revealed ? t`Hide` : t`Reveal`}
        progress={loading}
        disabled={loading}
        onClick={revealed ? handleHide : handleReveal}
        data-testid="toggle-security-service-password"
      />
    </InputGroup>
  )
}
