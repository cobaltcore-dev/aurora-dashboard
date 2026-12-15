import { render, screen, fireEvent } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$shareServerId"

type DetailProps = { routeId: string; projectId: string; shareNetworkId: string; shareServerId: string }

const h = vi.hoisted(() => ({
  invalidate: vi.fn(),
  detailProps: undefined as DetailProps | undefined,
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareNetworkId: "net-1", shareServerId: "srv-1" }),
  }),
  useRouter: () => ({ invalidate: h.invalidate }),
}))
vi.mock("../-components/ShareServerDetail", () => ({
  ShareServerDetail: (props: DetailProps) => {
    h.detailProps = props
    return null
  },
  ShareServerLoadError: ({ onRetry }: { onRetry: () => void }) => <button onClick={onRetry}>retry</button>,
}))

const options = (Route as unknown as { options: { component: ComponentType; errorComponent: ComponentType<unknown> } })
  .options

describe("share server of a share network (share-networks/$shareNetworkId/share-servers/$shareServerId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.detailProps = undefined
  })

  it("renders the share server detail under its own route id", () => {
    const Page = options.component
    render(<Page />)
    expect(h.detailProps).toEqual({
      projectId: "proj-1",
      shareNetworkId: "net-1",
      shareServerId: "srv-1",
      routeId:
        "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers/$shareServerId",
    })
  })

  it("resets the error boundary and invalidates the router on retry", () => {
    const reset = vi.fn()
    const ErrorComponent = options.errorComponent as ComponentType<{ error: Error; reset: () => void }>
    render(<ErrorComponent error={new Error("boom")} reset={reset} />)
    fireEvent.click(screen.getByText("retry"))
    expect(reset).toHaveBeenCalledOnce()
    expect(h.invalidate).toHaveBeenCalledOnce()
  })
})
