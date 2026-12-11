import { useNavigate, useMatches, useParams, useRouteContext } from "@tanstack/react-router"
import { useState, useEffect } from "react"
import {
  SideNavigation,
  SideNavigationList,
  SideNavigationGroup,
  SideNavigationItem,
  Divider,
} from "@cloudoperators/juno-ui-components/index"
import { isRouteInfo } from "@/client/routes/routeInfo"
import { Slot } from "@/client/components/Slot"
import type { NavChildItem, NavItem, NavSection } from "./buildNavSections"

interface SideNavBarProps {
  projectId: string
  projectName: string
  domainName?: string
  sections: NavSection[]
}

export const SideNavBar = ({ projectId, projectName, domainName, sections }: SideNavBarProps) => {
  const navigate = useNavigate()
  const matches = useMatches()
  const { provider, serviceType } = useParams({ strict: false }) as { provider?: string; serviceType?: string }
  const { slots } = useRouteContext({ strict: false })

  const navBadge = (service: string) => {
    if (!slots?.serviceBadge) return null
    return <Slot component={slots.serviceBadge} useShadowDOM={false} currentService={service} />
  }

  // Read active section/service from the deepest match that has meaningful RouteInfo staticData.
  // isRouteInfo uses an all-optional schema, so an empty {} also passes — require at least section
  // or service to be set so that stub routes (index/splat) don't shadow their layout parent.
  const activeMatch = [...matches]
    .reverse()
    .find(
      (m) => isRouteInfo(m.staticData) && (m.staticData.section !== undefined || m.staticData.service !== undefined)
    )
  const activeRouteInfo = activeMatch && isRouteInfo(activeMatch.staticData) ? activeMatch.staticData : undefined
  const activeSection = activeRouteInfo?.section ?? null
  // Extension mount routes carry only staticData.section (no static `service`), so fall back to
  // the $serviceType URL param to identify the active service and highlight its nav item.
  const activeService = activeRouteInfo?.service ?? serviceType ?? null

  // Track which sections should be forced open by incrementing a counter
  // This forces a remount of SideNavigationGroup since it doesn't expose onToggle
  const [forceOpenCounter, setForceOpenCounter] = useState<Record<string, number>>(() =>
    Object.fromEntries(sections.map((s) => [s.section, 0]))
  )

  // When navigating to a section, force it to expand by remounting
  useEffect(() => {
    if (activeSection) {
      setForceOpenCounter((prev) => ({ ...prev, [activeSection]: (prev[activeSection] || 0) + 1 }))
    }
  }, [activeSection])

  const isChildActive = (child: NavChildItem) =>
    matches.some((m) => m.routeId === child.routeId || m.routeId?.startsWith(`${child.routeId}/`))

  const isItemActive = (section: string, item: NavItem) => {
    const isStorageContainers = activeSection === "storage" && activeService === "containers"
    return (
      activeSection === section &&
      (isStorageContainers ? item.params.provider === provider : activeService === item.service)
    )
  }

  // Parents with child pages keep their own open state and expand whenever they become active.
  const activeParent = sections
    .flatMap(({ section, services }) => services.map((item) => ({ section, item })))
    .find(({ section, item }) => item.children?.length && isItemActive(section, item))?.item.service
  const [openParents, setOpenParents] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (activeParent) setOpenParents((prev) => (prev[activeParent] ? prev : { ...prev, [activeParent]: true }))
  }, [activeParent])

  const setParentOpen = (service: string, open: boolean) => setOpenParents((prev) => ({ ...prev, [service]: open }))

  return (
    <SideNavigation ariaLabel="Project Side Navigation">
      <>
        <SideNavigationList>
          <>
            <SideNavigationItem
              onClick={() => navigate({ to: "/projects/$projectId", params: { projectId } })}
              label={
                <>
                  {domainName && <p className="text-theme-light text-xs leading-4 font-bold">{domainName} /</p>}
                  <p className="leading-5 font-normal">{projectName}</p>
                </>
              }
            />
            <Divider spacing="1" />
            {sections.map(({ section, label, services }) => (
              <SideNavigationGroup key={`${section}-${forceOpenCounter[section]}`} label={label} open={true}>
                {services.map((item) => {
                  const children = item.children ?? []
                  const activeChild = children.find(isChildActive)
                  const isActive = isItemActive(section, item)
                  const isSelected = isActive && !activeChild

                  return (
                    <SideNavigationItem
                      key={item.service}
                      onClick={() => {
                        if (children.length) setParentOpen(item.service, true)
                        item.navigate(navigate)
                      }}
                      label={
                        <span className="flex items-start gap-2">
                          {item.label}
                          {navBadge(item.service)}
                        </span>
                      }
                      selected={isSelected}
                      {...(children.length
                        ? {
                            open: openParents[item.service] ?? false,
                            onToggle: (open: boolean) => setParentOpen(item.service, open),
                          }
                        : {})}
                    >
                      {children.length
                        ? children.map((child) => (
                            <SideNavigationItem
                              key={child.service}
                              onClick={() => child.navigate(navigate)}
                              label={child.label}
                              selected={isActive && child === activeChild}
                            />
                          ))
                        : undefined}
                    </SideNavigationItem>
                  )
                })}
              </SideNavigationGroup>
            ))}
          </>
        </SideNavigationList>
        {slots?.sideNavBanner && <Slot component={slots.sideNavBanner} />}
      </>
    </SideNavigation>
  )
}
