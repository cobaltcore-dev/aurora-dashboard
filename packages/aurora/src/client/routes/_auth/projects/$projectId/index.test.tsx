import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import type { ComponentType } from "react"
import { Route } from "./index"

const MANILA = { type: "sharev2", name: "manilav2" }

const h = vi.hoisted(() => ({
  availableServices: [] as { type: string; name: string }[],
  enabledServices: undefined as string[] | undefined,
  deniedServices: undefined as string[] | undefined,
  canListAny: true,
  navigate: vi.fn(),
  useSharedFileSystemPermissions: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useLoaderData: () => ({
    crumbProject: { name: "demo-project" },
    availableServices: h.availableServices,
    projectId: "project-1",
    description: "",
  }),
  useNavigate: () => h.navigate,
  useRouteContext: () => ({
    enabledServices: h.enabledServices,
    deniedServices: h.deniedServices,
    serviceExtensions: [],
  }),
}))
vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: h.useSharedFileSystemPermissions,
}))
vi.mock("@/client/hooks/useVolumePermissions", () => ({
  useVolumePermissions: () => ({ canListVolumes: false, canListSnapshots: false }),
}))
vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

const ProjectLanding = Route.options.component as ComponentType

const renderLanding = () =>
  render(
    <I18nProvider i18n={i18n}>
      <ProjectLanding />
    </I18nProvider>
  )

const cardLabels = () => screen.queryAllByTestId("service-card-label").map((label) => label.textContent)

beforeAll(() => {
  i18n.load("en", {})
  i18n.activate("en")
})

beforeEach(() => {
  vi.clearAllMocks()
  h.availableServices = [MANILA]
  h.enabledServices = undefined
  h.deniedServices = undefined
  h.canListAny = true
  h.useSharedFileSystemPermissions.mockImplementation(() => ({ canListAny: h.canListAny }))
})

describe("project landing page: Shared File System card", () => {
  it("shows the card with Manila in the catalog and a list permission, and opens the scope on click", () => {
    renderLanding()

    expect(cardLabels()).toContain("Shared File System")
    expect(h.useSharedFileSystemPermissions).toHaveBeenCalledWith("project-1", true)

    const card = screen.getAllByTestId("service-card").find((c) => within(c).queryByText("Shared File System"))!
    fireEvent.click(card)
    expect(h.navigate).toHaveBeenCalledWith({ to: "/projects/project-1/shared-file-system" })
  })

  it("hides the card and skips the permission query without Manila in the catalog", () => {
    h.availableServices = [{ type: "compute", name: "nova" }]
    renderLanding()

    expect(cardLabels()).not.toContain("Shared File System")
    expect(h.useSharedFileSystemPermissions).toHaveBeenCalledWith("project-1", false)
  })

  it("hides the card without any list permission", () => {
    h.canListAny = false
    renderLanding()

    expect(cardLabels()).not.toContain("Shared File System")
  })

  it("hides the card when the service is denied, even with permission", () => {
    h.deniedServices = ["shared-file-system"]
    renderLanding()

    expect(cardLabels()).not.toContain("Shared File System")
  })

  it("hides the card when an enabled-services list leaves it out", () => {
    h.enabledServices = ["volumes"]
    renderLanding()

    expect(cardLabels()).not.toContain("Shared File System")
  })

  it("shows the card when an enabled-services list includes it", () => {
    h.enabledServices = ["shared-file-system"]
    renderLanding()

    expect(cardLabels()).toEqual(["Shared File System"])
  })
})
