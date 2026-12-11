import { render, screen, fireEvent, within } from "@testing-library/react"
import { vi, describe, it, expect, beforeEach } from "vitest"
import { SideNavBar } from "./SideNavBar"
import { buildNavSections } from "./buildNavSections"
import { PortalProvider } from "@cloudoperators/juno-ui-components/index"
import { I18nProvider } from "@lingui/react"
import { ReactNode } from "react"
import { i18n } from "@lingui/core"

const mockNavigate = vi.fn()
let mockMatches: { routeId?: string; staticData?: Record<string, unknown> }[] = []

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useMatches: () => mockMatches,
  useParams: () => ({}),
  useRouteContext: () => ({ slots: undefined }),
}))

const TestingProvider = ({ children }: { children: ReactNode }) => (
  <PortalProvider>
    <I18nProvider i18n={i18n}>{children}</I18nProvider>
  </PortalProvider>
)

const ALL_SERVICES = [
  { type: "compute", name: "nova" },
  { type: "image", name: "glance" },
  { type: "object-store", name: "swift" },
  { type: "object-store-ceph", name: "ceph" },
]

// Activate i18n at module level so buildNavSections can call i18n._() during test setup
i18n.load({ en: {} })
i18n.activate("en")

const volumeSections = () =>
  buildNavSections(
    "proj-1",
    [...ALL_SERVICES, { type: "volumev3", name: "cinderv3" }],
    undefined,
    undefined,
    undefined,
    true
  )

const childPageSections = () =>
  buildNavSections(
    "proj-1",
    [
      { type: "volumev3", name: "cinderv3" },
      { type: "sharev2", name: "manilav2" },
      { type: "key-manager", name: "barbican" },
    ],
    undefined,
    undefined,
    undefined,
    true,
    true
  )

const navButton = (name: string) => screen.getByText(name).closest("button")

describe("SideNavBar child pages", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockMatches = []
  })

  const renderNav = () =>
    render(
      <TestingProvider>
        <SideNavBar projectId="proj-1" projectName="Test Project" sections={childPageSections()} />
      </TestingProvider>
    )

  it("keeps child pages collapsed until their parent is active", () => {
    renderNav()
    expect(screen.queryByText("Snapshots")).not.toBeInTheDocument()
    expect(screen.queryByText("Secrets")).not.toBeInTheDocument()
    expect(screen.queryByText("Shares")).not.toBeInTheDocument()
  })

  it("navigates and expands the children when the parent label is clicked", () => {
    renderNav()
    fireEvent.click(screen.getByText("Key Manager"))
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/authorization/key-manager/secrets",
      params: { projectId: "proj-1" },
    })
    expect(screen.getByText("Secrets")).toBeInTheDocument()
    expect(screen.getByText("Containers")).toBeInTheDocument()
    expect(screen.getByText("Orders")).toBeInTheDocument()
  })

  it("only expands and collapses the children when the chevron is clicked", () => {
    renderNav()
    const sfsItem = screen.getByText("Shared File System").closest("li") as HTMLElement
    fireEvent.click(within(sfsItem).getByRole("button", { name: "Expand section" }))
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(screen.getByText("Shares")).toBeInTheDocument()
    expect(screen.getByText("Share Networks")).toBeInTheDocument()
    expect(screen.getByText("Security Services")).toBeInTheDocument()

    fireEvent.click(within(sfsItem).getByRole("button", { name: "Collapse section" }))
    expect(mockNavigate).not.toHaveBeenCalled()
    expect(screen.queryByText("Shares")).not.toBeInTheDocument()
  })

  it("re-expands a collapsed parent when its label is clicked", () => {
    mockMatches = [
      { routeId: "/_auth/projects/$projectId/volumes/", staticData: { section: "storage", service: "volumes" } },
    ]
    renderNav()
    const volumesItem = screen.getByText("Volumes").closest("li") as HTMLElement
    fireEvent.click(within(volumesItem).getByRole("button", { name: "Collapse section" }))
    expect(screen.queryByText("Snapshots")).not.toBeInTheDocument()
    fireEvent.click(screen.getByText("Volumes"))
    expect(screen.getByText("Snapshots")).toBeInTheDocument()
  })

  it("navigates to a child page", () => {
    renderNav()
    fireEvent.click(screen.getByText("Shared File System"))
    fireEvent.click(screen.getByText("Security Services"))
    expect(mockNavigate).toHaveBeenLastCalledWith({
      to: "/projects/$projectId/shared-file-system/security-services",
      params: { projectId: "proj-1" },
    })
  })

  it("selects the parent page and expands it when its own page is active", () => {
    mockMatches = [
      { routeId: "/_auth/projects/$projectId/volumes/", staticData: { section: "storage", service: "volumes" } },
    ]
    renderNav()
    expect(navButton("Volumes")).toHaveClass("juno-sidenavigation-item-selected")
    expect(navButton("Snapshots")).not.toHaveClass("juno-sidenavigation-item-selected")
  })

  it.each([
    ["Snapshots", "Volumes", "storage", "volumes", "/_auth/projects/$projectId/volumes/snapshots/$snapshotId"],
    [
      "Containers",
      "Key Manager",
      "authorization",
      "key-manager",
      "/_auth/projects/$projectId/authorization/key-manager/containers/$containerId",
    ],
    [
      "Share Networks",
      "Shared File System",
      "storage",
      "shared-file-system",
      "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
    ],
  ])(
    "selects only %s (not %s) on its pages and keeps the parent expanded",
    (child, parent, section, service, routeId) => {
      mockMatches = [{ routeId, staticData: { section, service } }]
      renderNav()
      expect(navButton(child)).toHaveClass("juno-sidenavigation-item-selected")
      expect(navButton(parent)).not.toHaveClass("juno-sidenavigation-item-selected")
      expect(document.querySelectorAll(".juno-sidenavigation-item-selected")).toHaveLength(1)
    }
  )
})

describe("SideNavBar", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockMatches = []
  })

  const getDefaultProps = () => ({
    projectId: "proj-1",
    projectName: "Test Project",
    domainName: "Test Domain",
    sections: buildNavSections("proj-1", ALL_SERVICES),
  })

  describe("Compute Navigation", () => {
    it("renders Compute section when compute services are available", () => {
      render(
        <TestingProvider>
          <SideNavBar {...getDefaultProps()} />
        </TestingProvider>
      )

      expect(screen.getByText("Compute")).toBeInTheDocument()
    })

    it("renders Compute header", () => {
      render(
        <TestingProvider>
          <SideNavBar {...getDefaultProps()} />
        </TestingProvider>
      )

      expect(screen.getByText("Compute")).toBeInTheDocument()
    })

    it("renders Images link when glance service is available", () => {
      render(
        <TestingProvider>
          <SideNavBar {...getDefaultProps()} />
        </TestingProvider>
      )
      expect(screen.getByText("Images")).toBeInTheDocument()
    })

    it("does not render Images link when glance service is unavailable", () => {
      render(
        <TestingProvider>
          <SideNavBar
            {...getDefaultProps()}
            sections={buildNavSections("proj-1", [{ type: "compute", name: "nova" }])}
          />
        </TestingProvider>
      )

      expect(screen.queryByText("Images")).not.toBeInTheDocument()
    })

    it("renders Flavors link when nova service is available", () => {
      render(
        <TestingProvider>
          <SideNavBar {...getDefaultProps()} />
        </TestingProvider>
      )
      expect(screen.getByText("Flavors")).toBeInTheDocument()
    })

    it("does not render Flavors link when nova service is unavailable", () => {
      render(
        <TestingProvider>
          <SideNavBar
            {...getDefaultProps()}
            sections={buildNavSections("proj-1", [{ type: "image", name: "glance" }])}
          />
        </TestingProvider>
      )

      expect(screen.queryByText("Flavors")).not.toBeInTheDocument()
    })

    it("toggles compute section open/closed when Compute header is clicked", () => {
      render(
        <TestingProvider>
          <SideNavBar {...getDefaultProps()} />
        </TestingProvider>
      )

      expect(screen.getByText("Images")).toBeInTheDocument()

      fireEvent.click(screen.getByText("Compute"))
      expect(mockNavigate).not.toHaveBeenCalled()
      expect(screen.queryByText("Images")).not.toBeInTheDocument()

      fireEvent.click(screen.getByText("Compute"))
      expect(screen.getByText("Images")).toBeInTheDocument()
    })

    describe("Storage Navigation", () => {
      it("keeps Volumes in the Storage group and navigates to the existing route", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} sections={volumeSections()} />
          </TestingProvider>
        )
        expect(screen.queryByText("Block Storage")).not.toBeInTheDocument()
        expect(screen.queryByText("Volumes & Snapshots")).not.toBeInTheDocument()
        fireEvent.click(screen.getByText("Volumes"))
        expect(mockNavigate).toHaveBeenCalledWith({
          to: "/projects/$projectId/volumes",
          params: { projectId: "proj-1" },
        })
        fireEvent.click(screen.getByText("Storage"))
        expect(screen.queryByText("Volumes")).not.toBeInTheDocument()
        fireEvent.click(screen.getByText("Storage"))
        expect(screen.getByText("Volumes")).toBeInTheDocument()
      })

      it("renders Storage section when storage services are available", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        expect(screen.getByText("Storage")).toBeInTheDocument()
      })

      it("renders Swift link when swift service is available", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )
        expect(screen.getByText("Object Storage (Swift)")).toBeInTheDocument()
      })

      it("renders Storage section with Ceph when ceph service is available", () => {
        render(
          <TestingProvider>
            <SideNavBar
              {...getDefaultProps()}
              sections={buildNavSections("proj-1", [
                { type: "compute", name: "nova" },
                { type: "image", name: "glance" },
                { type: "object-store-ceph", name: "ceph" },
              ])}
            />
          </TestingProvider>
        )
        expect(screen.queryByText("Storage")).toBeInTheDocument()
        expect(screen.queryByText("Object Storage (Ceph)")).toBeInTheDocument()
        expect(screen.queryByText("Object Storage (Swift)")).not.toBeInTheDocument()
      })
    })

    describe("Navigation Behavior", () => {
      it("calls navigate with correct params when Flavors link is clicked", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )
        fireEvent.click(screen.getByText("Flavors"))

        expect(mockNavigate).toHaveBeenCalledWith({
          to: "/projects/$projectId/compute/flavors",
          params: { projectId: "proj-1" },
        })
      })

      it("calls navigate with correct params when Images link is clicked", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )
        fireEvent.click(screen.getByText("Images"))

        expect(mockNavigate).toHaveBeenCalledWith({
          to: "/projects/$projectId/compute/images",
          params: { projectId: "proj-1" },
        })
      })

      it("does not navigate when Compute header is clicked (toggles section instead)", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        fireEvent.click(screen.getByText("Compute"))

        expect(mockNavigate).not.toHaveBeenCalled()
      })
    })

    describe("Context Block", () => {
      it("renders domain with trailing slash and project name on separate line", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )
        expect(screen.getByText("Test Domain /")).toBeInTheDocument()
        expect(screen.getByText("Test Project")).toBeInTheDocument()
      })

      it("omits domain line when domainName is not provided", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} domainName={undefined} />
          </TestingProvider>
        )
        expect(screen.queryByText("Test Domain /")).not.toBeInTheDocument()
        expect(screen.getByText("Test Project")).toBeInTheDocument()
      })

      it("navigates to project overview when context block is clicked", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )
        fireEvent.click(screen.getByText("Test Project"))
        expect(mockNavigate).toHaveBeenCalledWith({
          to: "/projects/$projectId",
          params: { projectId: "proj-1" },
        })
      })
    })

    describe("Active State", () => {
      it("marks Images as selected when on images route", () => {
        mockMatches = [{ staticData: { section: "compute", service: "images" } }]

        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        const imagesLink = screen.getByText("Images").closest("button")
        expect(imagesLink).toBeInTheDocument()
        expect(imagesLink).toHaveClass("juno-sidenavigation-item-selected")
      })

      it("marks Images as selected on image detail page", () => {
        mockMatches = [{ staticData: { section: "compute", service: "images", isDetail: true } }]

        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        const imagesLink = screen.getByText("Images").closest("button")
        expect(imagesLink).toHaveClass("juno-sidenavigation-item-selected")
      })

      it("marks Flavors as selected when on flavors route", () => {
        mockMatches = [{ staticData: { section: "compute", service: "flavors" } }]

        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        const flavorsLink = screen.getByText("Flavors").closest("button")
        expect(flavorsLink).toHaveClass("juno-sidenavigation-item-selected")
      })
    })

    describe("Edge Cases", () => {
      it("does not render Storage section when no storage services are available", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} sections={buildNavSections("proj-1", [])} />
          </TestingProvider>
        )

        expect(screen.queryByText("Compute")).not.toBeInTheDocument()
        expect(screen.queryByText("Storage")).not.toBeInTheDocument()
        expect(screen.queryByText("Object Storage (Ceph)")).not.toBeInTheDocument()
      })

      it("handles malformed service data gracefully", () => {
        expect(() => {
          render(
            <TestingProvider>
              <SideNavBar
                {...getDefaultProps()}
                sections={buildNavSections("proj-1", [
                  { type: "", name: "" },
                  { type: "unknown", name: "unknown" },
                ])}
              />
            </TestingProvider>
          )
        }).not.toThrow()
      })

      it("renders both Compute and Storage sections when both are available", () => {
        render(
          <TestingProvider>
            <SideNavBar {...getDefaultProps()} />
          </TestingProvider>
        )

        expect(screen.getByText("Compute")).toBeInTheDocument()
        expect(screen.getByText("Storage")).toBeInTheDocument()
      })
    })
  })
})
