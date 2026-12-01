import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ShareSnapshotLayout } from "./ShareSnapshotLayout"

const h = vi.hoisted(() => ({
  snapshot: undefined as { id: string; name?: string | null } | undefined,
  setBreadcrumb: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({ Outlet: () => <div data-testid="outlet" /> }))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: h.setBreadcrumb }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getSnapshotById: { useQuery: () => ({ data: h.snapshot }) } } },
}))

describe("ShareSnapshotLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.snapshot = undefined
  })

  it("sets the snapshot's crumb to its ID while loading and renders the child route", () => {
    render(<ShareSnapshotLayout projectId="proj-1" snapshotId="snap-1" routeId="layout-route" />)

    expect(h.setBreadcrumb).toHaveBeenCalledWith("layout-route", "snap-1")
    expect(screen.getByTestId("outlet")).toBeInTheDocument()
  })

  it("sets the snapshot's crumb to its name once loaded", () => {
    h.snapshot = { id: "snap-1", name: "my-snapshot" }
    render(<ShareSnapshotLayout projectId="proj-1" snapshotId="snap-1" routeId="layout-route" />)

    expect(h.setBreadcrumb).toHaveBeenCalledWith("layout-route", "my-snapshot")
  })

  it("keeps the ID as the crumb for an unnamed snapshot", () => {
    h.snapshot = { id: "snap-1", name: null }
    render(<ShareSnapshotLayout projectId="proj-1" snapshotId="snap-1" routeId="layout-route" />)

    expect(h.setBreadcrumb).toHaveBeenLastCalledWith("layout-route", "snap-1")
  })
})
