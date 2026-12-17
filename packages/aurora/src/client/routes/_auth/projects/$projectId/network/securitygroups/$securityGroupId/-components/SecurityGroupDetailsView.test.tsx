import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { SecurityGroupDetailsView } from "./SecurityGroupDetailsView"
import type { SecurityGroup, SecurityGroupRule } from "@/server/Network/types/securityGroup"

vi.mock("./-details/SecurityGroupRBACPolicies", () => ({
  SecurityGroupRBACPolicies: () => <div>RBAC policies panel</div>,
}))

const mockRules: SecurityGroupRule[] = [
  {
    id: "rule-1",
    direction: "ingress",
    protocol: "tcp",
    port_range_min: 80,
    port_range_max: 80,
    remote_ip_prefix: "0.0.0.0/0",
    description: "HTTP traffic",
    ethertype: "IPv4",
  },
  {
    id: "rule-2",
    direction: "egress",
    protocol: "tcp",
    port_range_min: 443,
    port_range_max: 443,
    remote_ip_prefix: "0.0.0.0/0",
    description: "HTTPS traffic",
    ethertype: "IPv4",
  },
  {
    id: "rule-3",
    direction: "ingress",
    protocol: "icmp",
    port_range_min: null,
    port_range_max: null,
    remote_ip_prefix: "10.0.0.0/8",
    description: "ICMP ping",
    ethertype: "IPv4",
  },
]

const mockSecurityGroup: SecurityGroup = {
  id: "sg-123",
  name: "web-servers",
  description: "Security group for web servers",
  project_id: "project-456",
  tenant_id: "tenant-789",
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-02T00:00:00Z",
  revision_number: 1,
  tags: ["production", "web"],
  stateful: true,
  shared: false,
  security_group_rules: [],
}

const mockCurrentProjectId = "project-456"

const createWrapper =
  () =>
  ({ children }: { children: React.ReactNode }) => (
    <I18nProvider i18n={i18n}>
      <PortalProvider>{children}</PortalProvider>
    </I18nProvider>
  )

describe("SecurityGroupDetailsView", () => {
  afterEach(() => {
    cleanup()
  })

  const defaultFilterControls = {
    searchTerm: "",
    onSearchChange: vi.fn(),
    sortSettings: {
      sortBy: "direction" as const,
      sortDirection: "asc" as const,
      options: [
        { value: "direction", label: "Direction" },
        { value: "protocol", label: "Protocol" },
        { value: "description", label: "Description" },
      ],
    },
    onSortChange: vi.fn(),
    filterSettings: {
      selectedFilters: [],
      filters: [
        {
          displayName: "Direction",
          filterName: "direction",
          values: ["all", "ingress", "egress"],
          supportsMultiValue: false,
        },
      ],
    },
    onFilterChange: vi.fn(),
  }

  const defaultPermissions = {
    canView: true,
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canCreateRule: true,
    canDeleteRule: true,
    canManageAccess: true,
    canViewRBAC: true,
  }

  it("renders all security group fields", () => {
    render(
      <SecurityGroupDetailsView
        securityGroup={mockSecurityGroup}
        filteredAndSortedRules={mockSecurityGroup.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    expect(screen.getByText("sg-123")).toBeInTheDocument()
    expect(screen.getByText("Security group for web servers")).toBeInTheDocument()
    expect(screen.getByText("project-456")).toBeInTheDocument()
    expect(screen.getByText("production, web")).toBeInTheDocument()
  })

  it("shows the details section under an h2 heading", () => {
    render(
      <SecurityGroupDetailsView
        securityGroup={mockSecurityGroup}
        filteredAndSortedRules={mockSecurityGroup.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    expect(screen.getByRole("heading", { level: 2, name: "General Security Group Data" })).toBeInTheDocument()
  })

  it("lists Name, Description, ID and Tags in the left column", () => {
    const { container } = render(
      <SecurityGroupDetailsView
        securityGroup={mockSecurityGroup}
        filteredAndSortedRules={mockSecurityGroup.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    const leftColumn = container.querySelectorAll("dl")[0]
    const terms = Array.from(leftColumn.querySelectorAll("dt"), (term) => term.textContent)
    expect(terms).toEqual(["Name", "Description", "ID", "Tags"])
  })

  it("falls back to the Rules tab when the RBAC tab disappears while it is open", async () => {
    const user = userEvent.setup()
    const renderView = (canViewRBAC: boolean) => (
      <SecurityGroupDetailsView
        securityGroup={mockSecurityGroup}
        filteredAndSortedRules={mockRules}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={{ ...defaultPermissions, canViewRBAC }}
      />
    )
    const { rerender } = render(renderView(true), { wrapper: createWrapper() })

    await user.click(screen.getByRole("button", { name: "RBAC Policies" }))
    expect(screen.getByText("RBAC policies panel")).toBeInTheDocument()

    rerender(renderView(false))

    expect(screen.queryByText("RBAC policies panel")).not.toBeInTheDocument()
    expect(screen.getByText("HTTP traffic")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Rules" })).toHaveAttribute("aria-current", "true")
  })

  it("displays the empty-value placeholder for missing description", () => {
    const sgWithoutDescription = { ...mockSecurityGroup, description: null }
    render(
      <SecurityGroupDetailsView
        securityGroup={sgWithoutDescription}
        filteredAndSortedRules={sgWithoutDescription.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    expect(screen.getAllByText("- -").length).toBeGreaterThan(0)
  })

  it("displays the empty-value placeholder for empty tags", () => {
    const sgWithoutTags = { ...mockSecurityGroup, tags: [] }
    render(
      <SecurityGroupDetailsView
        securityGroup={sgWithoutTags}
        filteredAndSortedRules={sgWithoutTags.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    expect(screen.getAllByText("- -").length).toBeGreaterThan(0)
  })

  it("displays boolean values as Yes/No", () => {
    render(
      <SecurityGroupDetailsView
        securityGroup={mockSecurityGroup}
        filteredAndSortedRules={mockSecurityGroup.security_group_rules || []}
        onDeleteRule={() => {}}
        filterControls={defaultFilterControls}
        availableSecurityGroups={[]}
        currentProjectId={mockCurrentProjectId}
        permissions={defaultPermissions}
      />,
      {
        wrapper: createWrapper(),
      }
    )

    expect(screen.getByText("Yes")).toBeInTheDocument()
    expect(screen.getByText("No")).toBeInTheDocument()
  })

  describe("Client-side filtering", () => {
    const sgWithRules = { ...mockSecurityGroup, security_group_rules: mockRules }

    it("filters rules by direction - ingress", () => {
      const filterControls = {
        ...defaultFilterControls,
        filterSettings: {
          ...defaultFilterControls.filterSettings,
          selectedFilters: [{ name: "direction", value: "ingress" }],
        },
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter((rule) => rule.direction === "ingress")

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show 2 ingress rules
      expect(screen.getByText("HTTP traffic")).toBeInTheDocument()
      expect(screen.getByText("ICMP ping")).toBeInTheDocument()
      // Should not show egress rule
      expect(screen.queryByText("HTTPS traffic")).not.toBeInTheDocument()
    })

    it("filters rules by direction - egress", () => {
      const filterControls = {
        ...defaultFilterControls,
        filterSettings: {
          ...defaultFilterControls.filterSettings,
          selectedFilters: [{ name: "direction", value: "egress" }],
        },
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter((rule) => rule.direction === "egress")

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show 1 egress rule
      expect(screen.getByText("HTTPS traffic")).toBeInTheDocument()
      // Should not show ingress rules
      expect(screen.queryByText("HTTP traffic")).not.toBeInTheDocument()
      expect(screen.queryByText("ICMP ping")).not.toBeInTheDocument()
    })

    it("filters rules by search term - description", () => {
      const filterControls = {
        ...defaultFilterControls,
        searchTerm: "HTTPS",
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter((rule) => rule.description?.toLowerCase().includes("https"))

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show only HTTPS rule
      expect(screen.getByText("HTTPS traffic")).toBeInTheDocument()
      expect(screen.queryByText("HTTP traffic")).not.toBeInTheDocument()
      expect(screen.queryByText("ICMP ping")).not.toBeInTheDocument()
    })

    it("filters rules by search term - protocol", () => {
      const filterControls = {
        ...defaultFilterControls,
        searchTerm: "icmp",
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter((rule) => rule.protocol?.toLowerCase().includes("icmp"))

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show only ICMP rule
      expect(screen.getByText("ICMP ping")).toBeInTheDocument()
      expect(screen.queryByText("HTTP traffic")).not.toBeInTheDocument()
      expect(screen.queryByText("HTTPS traffic")).not.toBeInTheDocument()
    })

    it("filters rules by search term - IP prefix", () => {
      const filterControls = {
        ...defaultFilterControls,
        searchTerm: "10.0.0",
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter((rule) => rule.remote_ip_prefix?.toLowerCase().includes("10.0.0"))

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show only rule with 10.0.0.0/8
      expect(screen.getByText("ICMP ping")).toBeInTheDocument()
      expect(screen.queryByText("HTTP traffic")).not.toBeInTheDocument()
      expect(screen.queryByText("HTTPS traffic")).not.toBeInTheDocument()
    })

    it("combines direction and search filters", () => {
      const filterControls = {
        ...defaultFilterControls,
        searchTerm: "HTTP",
        filterSettings: {
          ...defaultFilterControls.filterSettings,
          selectedFilters: [{ name: "direction", value: "ingress" }],
        },
      }

      // Manually filter the rules for this test (mimicking what the hook does)
      const filteredRules = mockRules.filter(
        (rule) => rule.direction === "ingress" && rule.description?.toLowerCase().includes("http")
      )

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show only HTTP ingress rule (not HTTPS egress)
      expect(screen.getByText("HTTP traffic")).toBeInTheDocument()
      expect(screen.queryByText("HTTPS traffic")).not.toBeInTheDocument()
      expect(screen.queryByText("ICMP ping")).not.toBeInTheDocument()
    })

    it("shows all rules when no filters applied", () => {
      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={mockRules}
          onDeleteRule={() => {}}
          filterControls={defaultFilterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      // Should show all 3 rules
      expect(screen.getByText("HTTP traffic")).toBeInTheDocument()
      expect(screen.getByText("HTTPS traffic")).toBeInTheDocument()
      expect(screen.getByText("ICMP ping")).toBeInTheDocument()
    })

    it("shows empty state when filters match no rules", () => {
      const filterControls = {
        ...defaultFilterControls,
        searchTerm: "nonexistent",
      }

      // Empty filtered rules
      const filteredRules: typeof mockRules = []

      render(
        <SecurityGroupDetailsView
          securityGroup={sgWithRules}
          filteredAndSortedRules={filteredRules}
          onDeleteRule={() => {}}
          filterControls={filterControls}
          availableSecurityGroups={[]}
          currentProjectId={mockCurrentProjectId}
          permissions={defaultPermissions}
        />,
        {
          wrapper: createWrapper(),
        }
      )

      expect(screen.getByText("No Rules Found")).toBeInTheDocument()
      expect(
        screen.getByText("No rules match the current search or filters. Clear the search or filters to view all rules.")
      ).toBeInTheDocument()
    })
  })
})
