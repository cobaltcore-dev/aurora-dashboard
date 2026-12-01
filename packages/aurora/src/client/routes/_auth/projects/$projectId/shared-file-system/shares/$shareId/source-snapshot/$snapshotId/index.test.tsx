import { render, screen } from "@testing-library/react"
import type { ComponentType } from "react"
import { describe, expect, it, vi } from "vitest"
import { Route } from "./index"

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1", snapshotId: "snap-1" }),
  }),
  useRouter: () => ({ invalidate: vi.fn() }),
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/ShareSnapshotDetail",
  () => ({
    ShareSnapshotDetail: ({
      snapshotId,
      openedFrom,
    }: {
      snapshotId: string
      openedFrom: { from: string; shareId: string }
    }) => <div data-testid="detail">{`${snapshotId}:${openedFrom.from}/${openedFrom.shareId}`}</div>,
    ShareSnapshotLoadError: () => null,
  })
)

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("snapshot detail ($shareId/source-snapshot/$snapshotId/)", () => {
  it("renders the snapshot detail, telling it the page it is shown on", () => {
    render(<Page />)
    expect(screen.getByTestId("detail")).toHaveTextContent("snap-1:source-snapshot/share-1")
  })
})
