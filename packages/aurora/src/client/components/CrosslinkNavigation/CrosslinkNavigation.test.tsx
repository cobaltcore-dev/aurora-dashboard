import type { ReactNode } from "react"
import {
  type AnyRouter,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
  Link,
  redirect,
} from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { DynamicBreadcrumbProvider } from "@/client/context/DynamicBreadcrumbContext"
import { useSetBreadcrumb } from "@/client/hooks/useSetBreadcrumb"
import { CrosslinkNavigation } from "./CrosslinkNavigation"
import { isOutsideHierarchy, setupCrosslinkNavigation } from "./setupCrosslinkNavigation"

vi.unmock("@tanstack/react-router")

const { notify, dismiss } = vi.hoisted(() => ({
  notify: vi.fn<(render: (id: string | number) => ReactNode, options: object) => string>(() => "back-toast"),
  dismiss: vi.fn(),
}))
vi.mock("@cloudoperators/juno-ui-components", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@cloudoperators/juno-ui-components")>()),
  toast: { custom: notify, dismiss },
}))

const base = "/projects/p1"
const source = `${base}/containers/c1`
const secret = `${base}/secrets/s1`
const network = `${base}/networks/n1`

function SourcePage() {
  useSetBreadcrumb("/_auth/projects/$projectId/containers/$containerId", "my-container")
  return (
    <div>
      Container page
      <Link to={secret as string} state={{ crosslink: true }}>
        Open secret
      </Link>
    </div>
  )
}

function mount(initialEntries = [source], destinationLoader?: () => Promise<void>) {
  const root = createRootRoute({
    component: () => (
      <DynamicBreadcrumbProvider>
        <CrosslinkNavigation />
        <Outlet />
      </DynamicBreadcrumbProvider>
    ),
  })
  const auth = createRoute({ getParentRoute: () => root, id: "_auth", component: Outlet })
  const containers = createRoute({
    getParentRoute: () => auth,
    path: "/projects/$projectId/containers",
    staticData: { crumb: { text: "Containers" } },
    component: Outlet,
  })
  const container = createRoute({
    getParentRoute: () => containers,
    path: "$containerId",
    component: SourcePage,
  })
  const secrets = createRoute({
    getParentRoute: () => auth,
    path: "/projects/$projectId/secrets/$secretId",
    component: () => <div>Secret page</div>,
    loader: destinationLoader,
  })
  const networks = createRoute({
    getParentRoute: () => auth,
    path: "/projects/$projectId/networks/$networkId",
    component: () => <div>Network page</div>,
  })
  const initialRedirect = createRoute({
    getParentRoute: () => root,
    path: "/initial-redirect",
    beforeLoad: () => {
      throw redirect({ to: source as string })
    },
  })
  const router = createRouter({
    routeTree: root.addChildren([
      initialRedirect,
      auth.addChildren([containers.addChildren([container]), secrets, networks]),
    ]),
    history: createMemoryHistory({ initialEntries }),
  })
  render(
    <I18nProvider i18n={i18n}>
      <RouterProvider router={router} />
    </I18nProvider>
  )
  return router
}

async function navigate(router: ReturnType<typeof mount>, to: string, crosslink = false) {
  await act(async () => {
    await router.navigate({ to, state: { crosslink } })
  })
}

describe("crosslink navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(window, "scrollTo").mockImplementation(() => {})
    i18n.load("en", {})
    i18n.activate("en")
  })

  it.each([
    [source, secret, true],
    [source, `${base}/containers`, false],
    [`${base}/containers`, source, false],
    [source, `${source}/children/one`, false],
    [source, `${source}/`, false],
    [source, `${base}/containers/c10`, true],
  ])("classifies hierarchy %s → %s", (from, to, expected) => {
    expect(isOutsideHierarchy(from, to)).toBe(expected)
  })

  it("shows a persistent, dismissible top-right toast only after a marked crosslink resolves", async () => {
    mount()
    await screen.findByText("Container page")
    await userEvent.click(screen.getByRole("link", { name: "Open secret" }))
    await waitFor(() => expect(notify).toHaveBeenCalledOnce())
    expect(notify).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ duration: Infinity, dismissible: true, position: "top-right" })
    )
    const { container } = render(<I18nProvider i18n={i18n}>{notify.mock.calls[0][0]("back-toast")}</I18nProvider>)
    expect(screen.getByRole("button", { name: "Back to Containers / my-container" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Dismiss back shortcut" })).toBeInTheDocument()
    expect(container.querySelector(".juno-toast")).not.toBeInTheDocument()
    expect(container.querySelector(".juno-icon-info")).not.toBeInTheDocument()
    expect(container.querySelector(".app-crosslink-notification")).toHaveClass(
      "bg-theme-background-lvl-1",
      "border-theme-default",
      "shadow-theme-default"
    )
    expect(screen.getByRole("button", { name: "Back to Containers / my-container" })).toHaveClass(
      "juno-button-small-size"
    )
  })

  it("does not show a toast for ordinary sidebar or hierarchy navigation", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret)
    expect(notify).not.toHaveBeenCalled()
    await navigate(router, source)
    await navigate(router, `${base}/containers`, true)
    expect(notify).not.toHaveBeenCalled()
  })

  it("shows the toast after an initial redirect, even when onBeforeNavigate is skipped", async () => {
    const router = mount(["/initial-redirect"])
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    expect(notify).toHaveBeenCalledOnce()
  })

  it("waits for a slow destination loader before showing crosslink feedback", async () => {
    let resolveLoader!: () => void
    const loader = new Promise<void>((resolve) => {
      resolveLoader = resolve
    })
    const router = mount([source], () => loader)
    await screen.findByText("Container page")
    let navigation!: Promise<void>
    await act(async () => {
      navigation = router.navigate({ to: secret as string, state: { crosslink: true } })
    })
    expect(notify).not.toHaveBeenCalled()
    await act(async () => {
      resolveLoader()
      await navigation
    })
    await screen.findByText("Secret page")
    expect(notify).toHaveBeenCalledOnce()
  })

  it("keeps a pending crosslink when a second load starts for the same destination", () => {
    type Location = { pathname: string; state: { __TSR_key: string; crosslink?: boolean } }
    type Event = { fromLocation: Location; toLocation: Location }
    const handlers: Record<string, (event: Event) => void> = {}
    const fromLocation = { pathname: source, state: { __TSR_key: "source" } }
    const toLocation = { pathname: secret, state: { __TSR_key: "destination", crosslink: true } }
    const router = {
      state: { location: fromLocation },
      subscribe: (event: string, callback: (event: Event) => void) => {
        handlers[event] = callback
        return () => {}
      },
      history: { back: vi.fn() },
    } as unknown as AnyRouter
    const cleanup = setupCrosslinkNavigation(router, () => "Instances / my-instance")
    handlers.onBeforeLoad({ fromLocation, toLocation })
    handlers.onBeforeLoad({ fromLocation: toLocation, toLocation })
    handlers.onResolved({ fromLocation, toLocation })
    expect(notify).toHaveBeenCalledOnce()
    cleanup()
  })

  it("dismisses on leaving the landing page and does not replay on browser back/forward", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    await navigate(router, network)
    expect(dismiss).toHaveBeenCalledWith("back-toast")
    await act(async () => router.history.back())
    await screen.findByText("Secret page")
    await act(async () => router.history.back())
    await screen.findByText("Container page")
    await act(async () => router.history.forward())
    await screen.findByText("Secret page")
    expect(notify).toHaveBeenCalledOnce()
  })

  it("replaces the previous return toast when following another crosslink", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    await navigate(router, network, true)
    expect(notify).toHaveBeenCalledTimes(2)
    expect(dismiss).toHaveBeenCalledWith("back-toast")
  })

  it("does not show a toast on a direct landing-page load", async () => {
    mount([secret])
    await screen.findByText("Secret page")
    expect(notify).not.toHaveBeenCalled()
  })

  it("keeps the toast on landing-page search changes without creating another", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    await act(async () => {
      await router.navigate({ to: secret as string, search: { tab: "details" } as never })
    })
    expect(notify).toHaveBeenCalledOnce()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it("cleans up its toast when the navigation listener unmounts", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    const { cleanup } = await import("@testing-library/react")
    cleanup()
    expect(dismiss).toHaveBeenCalledWith("back-toast")
  })

  it("dismisses the compact shortcut without navigating or replaying it", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    const back = vi.spyOn(router.history, "back")
    render(<I18nProvider i18n={i18n}>{notify.mock.calls[0][0]("back-toast")}</I18nProvider>)
    await userEvent.click(screen.getByRole("button", { name: "Dismiss back shortcut" }))
    expect(dismiss).toHaveBeenCalledWith("back-toast")
    expect(back).not.toHaveBeenCalled()
    await navigate(router, network)
    await act(async () => router.history.back())
    await screen.findByText("Secret page")
    expect(notify).toHaveBeenCalledOnce()
  })

  it("uses an accessible back button that invokes browser back", async () => {
    const router = mount()
    await screen.findByText("Container page")
    await navigate(router, secret, true)
    const back = vi.spyOn(router.history, "back")
    const message = notify.mock.calls[0][0]("back-toast")
    render(<I18nProvider i18n={i18n}>{message}</I18nProvider>)
    await userEvent.click(screen.getByRole("button", { name: /Back to/ }))
    expect(back).toHaveBeenCalledOnce()
    expect(dismiss).toHaveBeenCalledWith("back-toast")
    await screen.findByText("Container page")
  })
})
