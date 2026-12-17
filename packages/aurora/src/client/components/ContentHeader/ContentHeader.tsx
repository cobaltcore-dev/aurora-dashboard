import { useContext, type ReactNode } from "react"
import { Divider, ContentHeading } from "@cloudoperators/juno-ui-components"
import { Trans, useLingui } from "@lingui/react/macro"
import { Link, useRouteContext, useMatches, useParams } from "@tanstack/react-router"
import ClipboardText from "../ClipboardText"
import { Slot } from "../Slot"
import { isRouteInfo } from "@/client/routes/routeInfo"
import { STORAGE_PROVIDER } from "@/client/utils/storageProviders"
import { DynamicBreadcrumbContext } from "@/client/context/DynamicBreadcrumbContext"
import { resolveCrumbs, type ResolvedCrumb } from "@/client/hooks/useBreadcrumbs"

// Crumbs of the project page and above are level zero: their pages have no parent page.
const PROJECT_CHILD_ROUTE_PREFIX = "/_auth/projects/$projectId/"

/**
 * The immediate parent page of the page titled `title`, or undefined for top-level pages.
 * The last crumb is the current page only if every deeper match is an index route (routeId ending in
 * "/") rendering that same page, and its label must equal `title`. Otherwise — a detail page without its
 * own crumb, or a header whose title isn't the current crumb (e.g. a scope-level message on a child
 * page) — no parent is shown rather than a wrong one.
 */
function findParentCrumb(crumbs: ResolvedCrumb[], matchRouteIds: string[], title: string): ResolvedCrumb | undefined {
  const current = crumbs.at(-1)
  if (!current || current.label !== title) return undefined
  const deeperRouteIds = matchRouteIds.slice(matchRouteIds.lastIndexOf(current.routeId) + 1)
  if (!deeperRouteIds.every((routeId) => routeId.endsWith("/"))) return undefined
  const parent = crumbs.at(-2)
  return parent?.label && parent.routeId.startsWith(PROJECT_CHILD_ROUTE_PREFIX) ? parent : undefined
}

interface ContentHeaderProps {
  title: string
  projectId: string
  description?: string | null
  actions?: ReactNode
  badges?: ReactNode
}

export function ContentHeader({ title, projectId, description, actions, badges }: ContentHeaderProps) {
  const { slots } = useRouteContext({ strict: false })
  const matches = useMatches()
  const { provider } = useParams({ strict: false }) as { provider?: string }
  const { i18n } = useLingui()
  const { crumbs: dynamicCrumbs } = useContext(DynamicBreadcrumbContext)
  const parent = findParentCrumb(
    resolveCrumbs(matches, dynamicCrumbs, i18n),
    matches.map((m) => m.routeId),
    title
  )

  const activeMatch = [...matches].reverse().find((m) => isRouteInfo(m.staticData))
  const routeService = activeMatch && isRouteInfo(activeMatch.staticData) ? activeMatch.staticData.service : undefined

  // Storage routes share service: "containers" for both Swift and Ceph.
  // Distinguish them by the $provider param. Both sides of this are nav service keys,
  // not `$storageType` URL nouns — see STORAGE_TYPE.
  const currentService =
    routeService === "containers" && provider === STORAGE_PROVIDER.CEPH ? "ceph-containers" : routeService

  const slotActions =
    slots?.servicePageActions && currentService ? (
      <Slot component={slots.servicePageActions} useShadowDOM={false} currentService={currentService} />
    ) : null

  const serviceBanner =
    slots?.serviceBanner && currentService ? (
      <Slot component={slots.serviceBanner} useShadowDOM={false} currentService={currentService} />
    ) : null

  return (
    <header className="mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ContentHeading>
            {parent && (
              <span className="font-normal">
                <Link to={parent.to as never} params={parent.params as never} className="text-inherit hover:underline">
                  {parent.label}
                </Link>
                {" / "}
              </span>
            )}
            {title}
          </ContentHeading>
          {slotActions}
        </div>
        <div className="text-theme-light flex shrink-0 items-center gap-1 text-sm">
          <span className="font-semibold">
            <Trans>Project ID</Trans>:{" "}
          </span>
          <ClipboardText text={projectId} />
        </div>
      </div>
      {description && <p className="text-sm font-normal">{description}</p>}
      {serviceBanner}
      <Divider className="mt-4" />
      {(badges || actions) && (
        <div className="mt-3 flex items-start justify-between">
          <div className="flex items-center gap-2">{badges} </div>
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}
    </header>
  )
}
