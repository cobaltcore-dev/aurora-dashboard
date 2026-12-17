import { useContext, useEffect, useEffectEvent } from "react"
import { useRouter } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { DynamicBreadcrumbContext } from "@/client/context/DynamicBreadcrumbContext"
import { resolveCrumbs } from "@/client/hooks/useBreadcrumbs"
import { setupCrosslinkNavigation } from "./setupCrosslinkNavigation"

export function CrosslinkNavigation() {
  const router = useRouter()
  const { i18n } = useLingui()
  const { crumbs } = useContext(DynamicBreadcrumbContext)
  const getSourceLabel = useEffectEvent(() => {
    const labels = resolveCrumbs(router.state.matches, crumbs, i18n)
      .filter((crumb) => crumb.routeId.startsWith("/_auth/projects/$projectId/") && crumb.label)
      .map((crumb) => crumb.label)
    return labels.slice(-2).join(" / ") || router.state.location.pathname
  })

  // Router subscriptions are external event synchronization; keep dynamic crumbs current
  // without resubscribing and losing the toast's visit-local lifecycle.
  useEffect(() => setupCrosslinkNavigation(router, getSourceLabel), [router])
  return null
}
