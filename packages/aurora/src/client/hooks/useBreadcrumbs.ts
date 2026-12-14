import { useMatches, useNavigate } from "@tanstack/react-router"
import { useMemo, useContext } from "react"
import { useLingui } from "@lingui/react/macro"
import type { I18n } from "@lingui/core"
import type { MessageDescriptor } from "@lingui/core"
import { isRouteInfo, type Crumb, type RouteInfo } from "@/client/routes/routeInfo"
import { DynamicBreadcrumbContext } from "@/client/context/DynamicBreadcrumbContext"

/**
 * Returns the ordered breadcrumb chain for the current route.
 * Reads static crumbs from route staticData and dynamic crumbs from useSetBreadcrumb.
 * Works with any TanStack Router instance — suitable for embedded sub-apps (e.g. SCI services).
 *
 * Requirements:
 * - Must be rendered inside DynamicBreadcrumbProvider and a lingui I18nProvider
 * - To include SCI extension crumbs in OSS, use the Breadcrumbs component which merges BreadcrumbExtensionContext
 */
export type BreadcrumbItem = {
  label?: string
  icon?: string
  onClick?: () => void
  active?: boolean
}

/** A crumb resolved from a route match, with the target to navigate to. */
export type ResolvedCrumb = {
  routeId: string
  label?: string
  icon?: string
  to: string
  params: Record<string, string>
}

type CrumbMatch = { routeId: string; pathname: string; params: unknown; staticData?: unknown }

export function resolveCrumbs(matches: CrumbMatch[], dynamicCrumbs: Map<string, Crumb>, i18n: I18n): ResolvedCrumb[] {
  return matches
    .filter((m) => (isRouteInfo(m.staticData) && (m.staticData as RouteInfo).crumb) || dynamicCrumbs.has(m.routeId))
    .map((match) => {
      const dynamic = dynamicCrumbs.get(match.routeId)
      const staticCrumb = isRouteInfo(match.staticData) ? (match.staticData as RouteInfo).crumb : undefined
      const crumbText = dynamic?.text || staticCrumb?.text
      return {
        routeId: match.routeId,
        label: crumbText ? resolveCrumbText(crumbText, i18n) : undefined,
        icon: dynamic?.icon ?? staticCrumb?.icon,
        to: dynamic?.to ?? staticCrumb?.to ?? match.pathname,
        params: match.params as Record<string, string>,
      }
    })
}

export function useBreadcrumbs(): BreadcrumbItem[] {
  const { i18n } = useLingui()
  const navigate = useNavigate()
  const matches = useMatches()
  const { crumbs: dynamicCrumbs } = useContext(DynamicBreadcrumbContext)

  return useMemo(() => {
    const crumbs = resolveCrumbs(matches, dynamicCrumbs, i18n)

    return crumbs.map((crumb, i) => {
      const isLast = i === crumbs.length - 1
      return {
        label: crumb.label,
        icon: crumb.icon,
        onClick: isLast ? undefined : () => navigate({ to: crumb.to as never, params: crumb.params as never }),
        active: isLast,
      }
    })
  }, [matches, dynamicCrumbs, navigate, i18n, i18n.locale])
}

function resolveCrumbText(text: string | MessageDescriptor, i18n: I18n): string {
  return typeof text === "string" ? text : i18n._(text)
}
