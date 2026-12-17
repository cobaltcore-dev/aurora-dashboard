import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest"
import { render, screen, act } from "@testing-library/react"
import { ContentHeader } from "./ContentHeader"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { ReactNode } from "react"
import { useMatches } from "@tanstack/react-router"
import { DynamicBreadcrumbContext } from "@/client/context/DynamicBreadcrumbContext"
import type { Crumb } from "@/client/routes/routeInfo"

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useParams: vi.fn(() => ({})),
  useRouteContext: vi.fn(() => ({})),
  useMatches: vi.fn(() => []),
  Link: ({ to, params, children, ...props }: { to: string; params?: Record<string, string>; children: ReactNode }) => (
    <a href={to.replace(/\$(\w+)/g, (_, key: string) => params?.[key] ?? "")} {...props}>
      {children}
    </a>
  ),
}))

let dynamicCrumbs = new Map<string, Crumb>()

const Wrapper = ({ children }: { children: ReactNode }) => (
  <PortalProvider>
    <I18nProvider i18n={i18n}>
      <DynamicBreadcrumbContext.Provider value={{ crumbs: dynamicCrumbs, setCrumb: () => {} }}>
        {children}
      </DynamicBreadcrumbContext.Provider>
    </I18nProvider>
  </PortalProvider>
)

const params = { projectId: "proj-123" }
const match = (routeId: string, pathname: string, crumb?: Crumb) => ({
  routeId,
  pathname,
  params,
  staticData: crumb ? { crumb } : {},
})
const baseMatches = [
  match("/_auth", "/", { text: "Home", to: "/projects" }),
  match("/_auth/projects/$projectId", "/projects/proj-123"),
]

const setMatches = (matches: ReturnType<typeof match>[]) =>
  vi.mocked(useMatches).mockReturnValue(matches as unknown as ReturnType<typeof useMatches>)

describe("ContentHeader", () => {
  beforeAll(async () => {
    await act(async () => {
      i18n.activate("en")
    })
  })

  beforeEach(() => {
    dynamicCrumbs = new Map([["/_auth/projects/$projectId", { text: "My Project" }]])
    setMatches([])
  })

  describe("Rendering", () => {
    it("renders the title", () => {
      render(<ContentHeader title="Images" projectId="proj-123" />, { wrapper: Wrapper })
      expect(screen.getByText("Images")).toBeInTheDocument()
    })

    it("renders the project ID label", () => {
      render(<ContentHeader title="Images" projectId="proj-123" />, { wrapper: Wrapper })
      expect(screen.getByText(/Project ID/)).toBeInTheDocument()
    })

    it("renders the project ID value", () => {
      render(<ContentHeader title="Images" projectId="proj-123" />, { wrapper: Wrapper })
      expect(screen.getByText("proj-123")).toBeInTheDocument()
    })

    it("renders a long project ID in full (untruncated)", () => {
      render(<ContentHeader title="Flavors" projectId="a-very-long-project-id-value" />, { wrapper: Wrapper })
      expect(screen.getByText("a-very-long-project-id-value")).toBeInTheDocument()
    })

    it("renders actions when provided", () => {
      render(<ContentHeader title="Images" projectId="proj-123" actions={<button>Edit</button>} />, {
        wrapper: Wrapper,
      })
      expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument()
    })

    it("renders no actions slot when actions is omitted", () => {
      const { container } = render(<ContentHeader title="Images" projectId="proj-123" />, { wrapper: Wrapper })
      expect(container.querySelector(".justify-end")).not.toBeInTheDocument()
    })

    it("renders description when provided", () => {
      render(<ContentHeader title="Images" projectId="proj-123" description="My project desc" />, { wrapper: Wrapper })
      expect(screen.getByText("My project desc")).toBeInTheDocument()
    })

    it("does not render description paragraph when omitted", () => {
      render(<ContentHeader title="Images" projectId="proj-123" />, { wrapper: Wrapper })
      expect(screen.queryByText("My project desc")).not.toBeInTheDocument()
    })
  })

  describe("Parent context", () => {
    it("shows the parent list before a detail page title and links to it", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/compute/instances", "/projects/proj-123/compute/instances", {
          text: "Instances",
        }),
        match("/_auth/projects/$projectId/compute/instances/$instanceId", "/projects/proj-123/compute/instances/i-1"),
      ])
      dynamicCrumbs.set("/_auth/projects/$projectId/compute/instances/$instanceId", { text: "my-server" })

      render(<ContentHeader title="my-server" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Instances / my-server")
      expect(screen.getByRole("link", { name: "Instances" })).toHaveAttribute(
        "href",
        "/projects/proj-123/compute/instances"
      )
      const parentContext = screen.getByRole("link", { name: "Instances" }).parentElement
      expect(parentContext).toHaveClass("font-normal")
      expect(parentContext).toHaveTextContent(/^Instances \/$/)
      expect(parentContext).not.toHaveTextContent("my-server")
      expect(screen.getByRole("heading", { level: 1 })).not.toHaveClass("font-normal")
    })

    it("shows the parent page before a child list page title", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/authorization/key-manager", "/projects/proj-123/authorization/key-manager", {
          text: "Key Manager",
        }),
        match(
          "/_auth/projects/$projectId/authorization/key-manager/secrets",
          "/projects/proj-123/authorization/key-manager/secrets",
          { text: "Secrets" }
        ),
      ])

      render(<ContentHeader title="Secrets" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Key Manager / Secrets")
      expect(screen.getByRole("link", { name: "Key Manager" })).toHaveAttribute(
        "href",
        "/projects/proj-123/authorization/key-manager"
      )
      const parentContext = screen.getByRole("link", { name: "Key Manager" }).parentElement
      expect(parentContext).toHaveClass("font-normal")
      expect(parentContext).toHaveTextContent(/^Key Manager \/$/)
      expect(parentContext).not.toHaveTextContent("Secrets")
    })

    it("shows only the immediate parent of a nested detail page", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/shared-file-system", "/projects/proj-123/shared-file-system", {
          text: "Shared File System",
        }),
        match("/_auth/projects/$projectId/shared-file-system/shares", "/projects/proj-123/shared-file-system/shares", {
          text: "Shares",
        }),
        match(
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId",
          "/projects/proj-123/shared-file-system/shares/s-1"
        ),
      ])
      dynamicCrumbs.set("/_auth/projects/$projectId/shared-file-system/shares/$shareId", { text: "my-share" })

      render(<ContentHeader title="my-share" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Shares \/ my-share$/)
      expect(screen.queryByRole("link", { name: "Shared File System" })).not.toBeInTheDocument()
    })

    it("uses a crumb's own target and fills in the route params", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/shared-file-system/shares", "/projects/proj-123/shared-file-system/shares", {
          text: "Shares",
          to: "/projects/$projectId/shared-file-system/shares",
        }),
        match(
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId",
          "/projects/proj-123/shared-file-system/shares/s-1"
        ),
      ])
      dynamicCrumbs.set("/_auth/projects/$projectId/shared-file-system/shares/$shareId", { text: "my-share" })

      render(<ContentHeader title="my-share" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("link", { name: "Shares" })).toHaveAttribute(
        "href",
        "/projects/proj-123/shared-file-system/shares"
      )
    })

    it("shows no parent on a top-level page", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/compute/instances", "/projects/proj-123/compute/instances", {
          text: "Instances",
        }),
      ])

      render(<ContentHeader title="Instances" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Instances$/)
      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("shows no parent on the project overview", () => {
      setMatches(baseMatches)

      render(<ContentHeader title="My Project" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^My Project$/)
      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("shows no parent when the title is not part of the breadcrumb trail", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/compute/instances", "/projects/proj-123/compute/instances", {
          text: "Instances",
        }),
      ])

      render(<ContentHeader title="Something Else" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("shows no parent when the title equals an ancestor crumb but not the current page", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/shared-file-system", "/projects/proj-123/shared-file-system", {
          text: "Shared File System",
        }),
        match("/_auth/projects/$projectId/shared-file-system/shares", "/projects/proj-123/shared-file-system/shares", {
          text: "Shares",
        }),
        match(
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId",
          "/projects/proj-123/shared-file-system/shares/s-1"
        ),
      ])

      // Detail crumb not registered yet, and the share is named like its list
      render(<ContentHeader title="Shares" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.queryByRole("link")).not.toBeInTheDocument()
    })

    it("shows the correct parent when the current page is named like an ancestor", () => {
      setMatches([
        ...baseMatches,
        match("/_auth/projects/$projectId/shared-file-system", "/projects/proj-123/shared-file-system", {
          text: "Shared File System",
        }),
        match("/_auth/projects/$projectId/shared-file-system/shares", "/projects/proj-123/shared-file-system/shares", {
          text: "Shares",
        }),
        match(
          "/_auth/projects/$projectId/shared-file-system/shares/$shareId",
          "/projects/proj-123/shared-file-system/shares/s-1"
        ),
      ])
      dynamicCrumbs.set("/_auth/projects/$projectId/shared-file-system/shares/$shareId", { text: "Shared File System" })

      render(<ContentHeader title="Shared File System" projectId="proj-123" />, { wrapper: Wrapper })

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Shares \/ Shared File System$/)
    })
  })
})
