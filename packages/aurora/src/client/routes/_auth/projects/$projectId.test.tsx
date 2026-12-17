import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import type { ComponentType, ReactNode } from "react"
import { Route } from "./$projectId"

const MANILA = { type: "sharev2", name: "manilav2" }

const h = vi.hoisted(() => ({
  loaderData: {} as Record<string, unknown>,
  canListAny: true,
  navigate: vi.fn(),
  buildNavSections: vi.fn(() => []),
  useSharedFileSystemPermissions: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({ options, id, useNavigate: () => h.navigate }),
  useLoaderData: () => h.loaderData,
  useRouteContext: () => ({ enabledServices: undefined, deniedServices: undefined, serviceExtensions: [] }),
  Outlet: () => <div data-testid="project-outlet" />,
}))
vi.mock("@/client/routes/_auth/projects/-components/buildNavSections", () => ({
  buildNavSections: h.buildNavSections,
}))
vi.mock("@/client/routes/_auth/projects/-components/SideNavBar", () => ({
  SideNavBar: () => <nav data-testid="side-nav" />,
}))
vi.mock("@/client/components/Breadcrumbs", () => ({ Breadcrumbs: () => null }))
vi.mock("@/client/context/BreadcrumbExtensionContext", () => ({
  BreadcrumbExtensionProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: () => {} }))
vi.mock("@/client/hooks/useVolumePermissions", () => ({
  useVolumePermissions: () => ({ canListVolumes: false, canListSnapshots: false }),
}))
vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: h.useSharedFileSystemPermissions,
}))

const ProjectLayout = Route.options.component as ComponentType

const renderLayout = () =>
  render(
    <I18nProvider i18n={i18n}>
      <ProjectLayout />
    </I18nProvider>
  )

/** The SFS flag is buildNavSections' last argument. */
const sfsNavFlag = () => (h.buildNavSections.mock.calls.at(-1) as unknown[] | undefined)?.at(-1)

beforeAll(() => {
  i18n.load("en", {})
  i18n.activate("en")
})

beforeEach(() => {
  vi.clearAllMocks()
  h.loaderData = {
    projectId: "project-1",
    availableServices: [MANILA],
    crumbProject: { name: "demo-project" },
    crumbDomain: { name: "Default" },
  }
  h.canListAny = true
  h.useSharedFileSystemPermissions.mockImplementation(() => ({ canListAny: h.canListAny }))
})

describe("project layout: Shared File System nav wiring", () => {
  it("adds bottom padding only to the content area beside the side navigation", () => {
    renderLayout()

    const content = screen.getByTestId("project-outlet").closest(".app-project-content")
    expect(content).toHaveClass("pb-[10rem]")
    expect(content).not.toContainElement(screen.getByTestId("side-nav"))
    expect(screen.getByTestId("side-nav").closest(".pb-\\[10rem\\]")).toBeNull()
  })

  it("passes the SFS list permission to buildNavSections when granted", () => {
    renderLayout()

    expect(screen.getByTestId("side-nav")).toBeInTheDocument()
    expect(h.useSharedFileSystemPermissions).toHaveBeenCalledWith("project-1", true)
    expect(sfsNavFlag()).toBe(true)
  })

  it("passes false to buildNavSections without any SFS list permission", () => {
    h.canListAny = false
    renderLayout()

    expect(sfsNavFlag()).toBe(false)
  })

  it("skips the SFS permission query without Manila in the catalog", () => {
    h.loaderData.availableServices = [{ type: "compute", name: "nova" }]
    renderLayout()

    expect(h.useSharedFileSystemPermissions).toHaveBeenCalledWith("project-1", false)
  })

  it("skips the SFS permission query and the nav on a scope error", () => {
    h.loaderData.scopeError = { type: "scope_error", code: "UNAUTHORIZED", message: "Session changed" }
    renderLayout()

    expect(h.useSharedFileSystemPermissions).toHaveBeenCalledWith("project-1", false)
    expect(h.buildNavSections).not.toHaveBeenCalled()
  })
})
