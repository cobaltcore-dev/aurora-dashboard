import { useEffect } from "react"
import { Status } from "@cloudoperators/juno-ui-components"
import { useLingui } from "@lingui/react/macro"
import { trpcClient } from "@/client/trpcClient"

/**
 * 401 handling for the Shared File System scope: send the user to Sign-in and back here afterwards.
 *
 * Terminates the server session first (as AuthProvider's expiry handler does), so the landing route
 * does not bounce the user straight back on a still-valid BFF token. Then does a full-document redirect
 * rather than a client navigate, so AuthProvider re-reads the session instead of keeping its cached user.
 * Same flow as the Networks scope.
 */
export function SharedFileSystemUnauthorizedRedirect() {
  const { t } = useLingui()

  useEffect(() => {
    const { pathname, search, hash } = window.location
    const redirect = encodeURIComponent(pathname + search + hash)
    trpcClient.auth.terminateUserSession
      .mutate()
      .catch(() => {})
      .finally(() => {
        window.location.replace(`/?redirect=${redirect}`)
      })
  }, [])

  return <Status status="progress" title={t`Redirecting to Sign-in...`} />
}
