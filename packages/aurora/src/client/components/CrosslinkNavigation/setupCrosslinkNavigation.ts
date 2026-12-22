import type { AnyRouter } from "@tanstack/react-router"
import { toast } from "@cloudoperators/juno-ui-components"
import { getCrosslinkBackToast } from "./CrosslinkToastNotifications"

declare module "@tanstack/react-router" {
  interface HistoryState {
    crosslink?: boolean
  }
}

/** Ancestors and descendants are ordinary navigation, not crosslinks. */
export function isOutsideHierarchy(source: string, destination: string) {
  const from = source.replace(/\/+$/, "")
  const to = destination.replace(/\/+$/, "")
  return from !== to && !from.startsWith(`${to}/`) && !to.startsWith(`${from}/`)
}

/** Keep crosslink feedback local to one landing-page visit, not in browser history. */
export function setupCrosslinkNavigation(router: AnyRouter, getSourceLabel: () => string): () => void {
  let pending: { pathname: string; key: string; source: string } | undefined
  let landingPath: string | undefined
  let toastId: string | number | undefined
  const visited = new Set<string>()
  const initialKey = router.state.location.state.__TSR_key
  if (initialKey) visited.add(initialKey)

  const dismiss = () => {
    if (toastId !== undefined) toast.dismiss(toastId)
    toastId = undefined
    landingPath = undefined
  }

  // Unlike onBeforeNavigate, onBeforeLoad also fires while the router retains a
  // redirect state (for example after the initial authentication redirect).
  const unsubscribeBefore = router.subscribe("onBeforeLoad", ({ fromLocation, toLocation }) => {
    // A loader invalidation can start again after the URL has changed but before
    // the destination resolves. Preserve the source snapshot for that same visit.
    if (pending?.key === toLocation.state.__TSR_key && pending?.pathname === toLocation.pathname) return
    pending = undefined
    if (landingPath && landingPath !== toLocation.pathname) dismiss()
    if (
      fromLocation &&
      toLocation.state.crosslink &&
      toLocation.state.__TSR_key &&
      !visited.has(toLocation.state.__TSR_key) &&
      isOutsideHierarchy(fromLocation.pathname, toLocation.pathname)
    ) {
      pending = { pathname: toLocation.pathname, key: toLocation.state.__TSR_key, source: getSourceLabel() }
    }
  })

  const unsubscribeResolved = router.subscribe("onResolved", ({ toLocation }) => {
    const key = toLocation.state.__TSR_key
    const alreadyVisited = key ? visited.has(key) : true
    if (key) visited.add(key)
    const navigation = pending
    pending = undefined
    if (!navigation || navigation.pathname !== toLocation.pathname || navigation.key !== key || alreadyVisited) return
    const { source } = navigation
    dismiss()
    landingPath = toLocation.pathname
    const { message, ...options } = getCrosslinkBackToast(
      source,
      () => {
        dismiss()
        router.history.back()
      },
      dismiss
    )
    // Share the notification manager's positioning, queue and lifecycle. The compact
    // navigation surface has no semantic info icon or nested button backgrounds.
    toastId = toast.custom(() => message, {
      ...options,
      duration: Infinity,
      dismissible: true,
      position: "top-right",
      style: { width: "fit-content", maxWidth: "100%" },
    })
  })

  return () => {
    unsubscribeBefore()
    unsubscribeResolved()
    dismiss()
  }
}
