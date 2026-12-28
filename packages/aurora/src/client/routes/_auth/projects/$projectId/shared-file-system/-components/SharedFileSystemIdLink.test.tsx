import { cleanup, render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from "vitest"
import { act, ReactNode, type MouseEvent } from "react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { SharedFileSystemIdLink } from "./SharedFileSystemIdLink"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    search,
    state,
    children,
    className,
    onClick,
  }: {
    to: string
    params: Record<string, string>
    search?: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>)
    state?: { crosslink?: boolean }
    children: ReactNode
    className?: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
  }) => {
    const path = Object.entries(params ?? {}).reduce((acc, [k, v]) => acc.replace(`$${k}`, v), to)
    const resolved = typeof search === "function" ? search({ tab: "snapshots" }) : search
    const href = resolved ? `${path}?${new URLSearchParams(resolved).toString()}` : path
    return (
      <a href={href} className={className} onClick={onClick} data-crosslink={state?.crosslink}>
        {children}
      </a>
    )
  },
}))

type QueryResult = {
  status: "pending" | "success" | "error"
  data?: { id: string; name?: string | null; share_id?: string | null }
}
type QueryOptions = { enabled?: boolean }

const mockGetShare = vi.fn<(input: unknown, options: QueryOptions) => QueryResult>()
const mockGetShareNetwork = vi.fn<(input: unknown, options: QueryOptions) => QueryResult>()
const mockGetSnapshot = vi.fn<(input: unknown, options: QueryOptions) => QueryResult>()

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getShareById: { useQuery: (input: unknown, options: QueryOptions) => mockGetShare(input, options) },
      getShareNetworkById: { useQuery: (input: unknown, options: QueryOptions) => mockGetShareNetwork(input, options) },
      getSnapshotById: { useQuery: (input: unknown, options: QueryOptions) => mockGetSnapshot(input, options) },
    },
  },
}))

const mockPermissions = vi.fn()
vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => mockPermissions(),
}))

const SHARE_ID = "a1000000-0000-4000-8000-000000000001"
const SHARE_NETWORK_ID = "a3000000-0000-4000-8000-000000000001"
const SNAPSHOT_ID = "a2000000-0000-4000-8000-000000000001"

const pending: QueryResult = { status: "pending" }
const named = (id: string, name: string | null): QueryResult => ({ status: "success", data: { id, name } })

const TestWrapper = ({ children }: { children: ReactNode }) => (
  <I18nProvider i18n={i18n}>
    <PortalProvider>{children}</PortalProvider>
  </I18nProvider>
)

describe("SharedFileSystemIdLink", () => {
  beforeAll(async () => {
    await act(async () => {
      i18n.activate("en")
    })
  })

  beforeEach(() => {
    mockPermissions.mockReturnValue({ canReadShares: true, canReadShareNetworks: true, canReadSnapshots: true })
    mockGetShare.mockReturnValue(pending)
    mockGetShareNetwork.mockReturnValue(pending)
    mockGetSnapshot.mockReturnValue(pending)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("links the share name to the share detail, with the copyable ID beneath", () => {
    mockGetShare.mockReturnValue(named(SHARE_ID, "app-data-nfs"))
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    const link = screen.getByRole("link", { name: "app-data-nfs" })
    expect(link).toHaveAttribute("href", `/projects/proj-1/shared-file-system/shares/${SHARE_ID}`)
    expect(link).toHaveClass("text-inherit", "hover:underline")
    expect(screen.getByText(SHARE_ID)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SHARE_ID}`, "i") })).toBeInTheDocument()
    expect(mockGetShare).toHaveBeenCalledWith(
      { project_id: "proj-1", shareId: SHARE_ID },
      expect.objectContaining({ enabled: true, retry: false })
    )
  })

  it.each(["prod-network", undefined])("marks the Neutron network link as a crosslink with name %s", (name) => {
    render(<SharedFileSystemIdLink target="network" id="network-1" name={name} projectId="proj-1" />, {
      wrapper: TestWrapper,
    })

    expect(screen.getByRole("link", { name: name ?? "network-1" })).toHaveAttribute("data-crosslink", "true")
  })

  it("shows the name and copyable ID without a link for the page it is shown on", () => {
    mockGetShare.mockReturnValue(named(SHARE_ID, "app-data-nfs"))
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" isCurrentPage />, {
      wrapper: TestWrapper,
    })

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText("app-data-nfs")).toBeInTheDocument()
    expect(screen.getByText(SHARE_ID)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SHARE_ID}`, "i") })).toBeInTheDocument()
  })

  it("links the share network name to its detail", () => {
    mockGetShareNetwork.mockReturnValue(named(SHARE_NETWORK_ID, "prod-share-network"))
    render(<SharedFileSystemIdLink target="shareNetwork" id={SHARE_NETWORK_ID} projectId="proj-1" />, {
      wrapper: TestWrapper,
    })

    expect(screen.getByRole("link", { name: "prod-share-network" })).toHaveAttribute(
      "href",
      `/projects/proj-1/shared-file-system/share-networks/${SHARE_NETWORK_ID}`
    )
  })

  it("opens the share network under the share it is shown on when viaShareId is set", () => {
    mockGetShareNetwork.mockReturnValue(named(SHARE_NETWORK_ID, "prod-share-network"))
    render(
      <SharedFileSystemIdLink target="shareNetwork" id={SHARE_NETWORK_ID} projectId="proj-1" viaShareId="share-1" />,
      { wrapper: TestWrapper }
    )

    expect(screen.getByRole("link", { name: "prod-share-network" })).toHaveAttribute(
      "href",
      `/projects/proj-1/shared-file-system/shares/share-1/share-network/${SHARE_NETWORK_ID}`
    )
  })

  it("opens a snapshot as the source-snapshot Panel on the share it is shown on, keeping the tab", () => {
    mockGetSnapshot.mockReturnValue({
      status: "success",
      data: { id: SNAPSHOT_ID, name: "daily-snapshot", share_id: "share-2" },
    })
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" viaShareId="share-1" />, {
      wrapper: TestWrapper,
    })

    expect(screen.getByRole("link", { name: "daily-snapshot" })).toHaveAttribute(
      "href",
      `/projects/proj-1/shared-file-system/shares/share-1?tab=snapshots&panel=source-snapshot&id=${SNAPSHOT_ID}`
    )
  })

  it("opens a snapshot as a Panel on the share it belongs to without a share it is shown on", () => {
    mockGetSnapshot.mockReturnValue({
      status: "success",
      data: { id: SNAPSHOT_ID, name: "daily-snapshot", share_id: "share-2" },
    })
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(screen.getByRole("link", { name: "daily-snapshot" })).toHaveAttribute(
      "href",
      `/projects/proj-1/shared-file-system/shares/share-2?tab=snapshots&panel=snapshot&id=${SNAPSHOT_ID}`
    )
  })

  it("shows only the copyable snapshot ID when neither share is known", () => {
    mockGetSnapshot.mockReturnValue({
      status: "success",
      data: { id: SNAPSHOT_ID, name: "daily-snapshot", share_id: null },
    })
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(SNAPSHOT_ID)).toBeInTheDocument()
  })

  it("only queries the resource of its own target", () => {
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(mockGetSnapshot).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: true }))
    expect(mockGetShare).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(mockGetShareNetwork).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
  })

  it("shows - - and links the ID line when the resource has no name", () => {
    mockGetShare.mockReturnValue(named(SHARE_ID, null))
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(screen.getByText("- -")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: SHARE_ID })).toHaveAttribute(
      "href",
      `/projects/proj-1/shared-file-system/shares/${SHARE_ID}`
    )
  })

  it("treats a name equal to the ID as no name", () => {
    mockGetShare.mockReturnValue(named(SHARE_ID, SHARE_ID))
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(screen.getByText("- -")).toBeInTheDocument()
  })

  it.each([
    ["while the name loads", pending],
    ["when the lookup fails (deleted or not accessible)", { status: "error" } as QueryResult],
  ])("shows only the copyable ID, without a link, %s", (_, result) => {
    mockGetSnapshot.mockReturnValue(result)
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(SNAPSHOT_ID)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SNAPSHOT_ID}`, "i") })).toBeInTheDocument()
  })

  it("does not query and shows only the ID without read permission", () => {
    mockPermissions.mockReturnValue({ canReadShares: false, canReadShareNetworks: true, canReadSnapshots: true })
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" />, { wrapper: TestWrapper })

    expect(mockGetShare).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("does not query the snapshot and shows only its ID without snapshot read permission", () => {
    mockPermissions.mockReturnValue({ canReadShares: true, canReadShareNetworks: true, canReadSnapshots: false })
    render(<SharedFileSystemIdLink target="snapshot" id={SNAPSHOT_ID} projectId="proj-1" viaShareId="share-1" />, {
      wrapper: TestWrapper,
    })

    expect(mockGetSnapshot).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(SNAPSHOT_ID)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SNAPSHOT_ID}`, "i") })).toBeInTheDocument()
  })

  it("does not query the share network and shows only its ID without share network read permission", () => {
    mockPermissions.mockReturnValue({ canReadShares: true, canReadShareNetworks: false, canReadSnapshots: true })
    render(
      <SharedFileSystemIdLink target="shareNetwork" id={SHARE_NETWORK_ID} projectId="proj-1" viaShareId="share-1" />,
      { wrapper: TestWrapper }
    )

    expect(mockGetShareNetwork).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText(SHARE_NETWORK_ID)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SHARE_NETWORK_ID}`, "i") })).toBeInTheDocument()
  })

  it("does not query a non-UUID ID", () => {
    render(<SharedFileSystemIdLink target="share" id="not-a-uuid" projectId="proj-1" />, { wrapper: TestWrapper })

    expect(mockGetShare).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("renders plain ID with no link and no query when linkable=false", () => {
    render(<SharedFileSystemIdLink target="share" id={SHARE_ID} projectId="proj-1" linkable={false} />, {
      wrapper: TestWrapper,
    })

    expect(mockGetShare).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ enabled: false }))
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: new RegExp(`copy ${SHARE_ID}`, "i") })).toBeInTheDocument()
  })

  describe("target=network (other service)", () => {
    it("links the ID to the network detail without any lookup", () => {
      render(<SharedFileSystemIdLink target="network" id="net-abc" projectId="proj-1" />, { wrapper: TestWrapper })

      const link = screen.getByRole("link", { name: "net-abc" })
      expect(link).toHaveAttribute("href", "/projects/proj-1/network/networks/net-abc")
      expect(link).toHaveClass("text-inherit", "hover:underline")
      expect(mockGetShare).not.toHaveBeenCalled()
      expect(mockPermissions).not.toHaveBeenCalled()
    })

    it("reveals the copy icon on hover over the whole line, outside the link", () => {
      render(<SharedFileSystemIdLink target="network" id="net-abc" projectId="proj-1" />, { wrapper: TestWrapper })

      const link = screen.getByRole("link")
      const icon = screen.getByTestId("clipboard-copy-trigger")
      expect(icon).toHaveClass("opacity-0", "group-hover:opacity-100")
      expect(link.parentElement).toHaveClass("group")
      expect(link).not.toContainElement(icon)
    })

    it("renders plain ID with no link when linkable=false", () => {
      render(<SharedFileSystemIdLink target="network" id="net-abc" projectId="proj-1" linkable={false} />, {
        wrapper: TestWrapper,
      })

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
      expect(screen.getByRole("button", { name: /copy net-abc to clipboard/i })).toBeInTheDocument()
    })

    describe("with a resolved name", () => {
      it("links the name to the network detail with the ID beneath", () => {
        render(<SharedFileSystemIdLink target="network" id="net-abc" name="demo-private" projectId="proj-1" />, {
          wrapper: TestWrapper,
        })

        const link = screen.getByRole("link", { name: "demo-private" })
        expect(link).toHaveAttribute("href", "/projects/proj-1/network/networks/net-abc")
        expect(screen.getByText("net-abc")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: /copy net-abc to clipboard/i })).toBeInTheDocument()
        expect(mockGetShare).not.toHaveBeenCalled()
      })

      it("shows name and copyable ID without a link when linkable=false", () => {
        render(
          <SharedFileSystemIdLink
            target="network"
            id="net-abc"
            name="demo-private"
            projectId="proj-1"
            linkable={false}
          />,
          { wrapper: TestWrapper }
        )

        expect(screen.queryByRole("link")).not.toBeInTheDocument()
        expect(screen.getByText("demo-private")).toBeInTheDocument()
        expect(screen.getByRole("button", { name: /copy net-abc to clipboard/i })).toBeInTheDocument()
      })

      it("falls back to the ID link for a blank or null name", () => {
        render(<SharedFileSystemIdLink target="network" id="net-abc" name="  " projectId="proj-1" />, {
          wrapper: TestWrapper,
        })
        expect(screen.getByRole("link", { name: "net-abc" })).toBeInTheDocument()
      })

      it("does not bubble a link click to a parent", () => {
        const onParentClick = vi.fn()
        render(
          <div onClick={onParentClick}>
            <SharedFileSystemIdLink target="network" id="net-abc" name="demo-private" projectId="proj-1" />
          </div>,
          { wrapper: TestWrapper }
        )
        fireEvent.click(screen.getByRole("link", { name: "demo-private" }))
        expect(onParentClick).not.toHaveBeenCalled()
      })

      it("does not bubble an ID-link click to a parent either", () => {
        const onParentClick = vi.fn()
        render(
          <div onClick={onParentClick}>
            <SharedFileSystemIdLink target="network" id="net-abc" projectId="proj-1" />
          </div>,
          { wrapper: TestWrapper }
        )
        fireEvent.click(screen.getByRole("link", { name: "net-abc" }))
        expect(onParentClick).not.toHaveBeenCalled()
      })
    })
  })
})
