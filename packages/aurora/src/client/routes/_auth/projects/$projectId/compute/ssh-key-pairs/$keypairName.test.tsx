import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import type { Keypair } from "@/server/Compute/types/keypair"
import { Route } from "./$keypairName"

vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))
vi.mock("./-components/KeypairDetailsView", () => ({
  KeypairDetailsView: ({ keypair }: { keypair: Keypair }) => <p data-testid="details">{keypair.name}</p>,
}))
vi.mock("./-components/BackToKeypairs", () => ({
  BackToKeypairs: () => <button>Back to SSH Key Pairs</button>,
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: vi.fn() }))

type LoaderData = { keypair: Keypair | null; errorCode: string | null; errorMessage: string | null }

async function renderRoute(loaderData: LoaderData, keypairName = "my-key") {
  const RouteComponent = Route.options.component
  if (!RouteComponent) throw new Error("Detail route component is missing")

  vi.spyOn(Route, "useParams").mockReturnValue({ projectId: "test-project", keypairName })
  vi.spyOn(Route, "useLoaderData").mockReturnValue(loaderData)

  await act(async () => {
    render(
      <I18nProvider i18n={i18n}>
        <RouteComponent />
      </I18nProvider>
    )
  })
}

describe("Keypair detail route", () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("renders the header and detail view on success", async () => {
    await renderRoute({
      keypair: { name: "my-key", fingerprint: "aa:bb", type: "ssh" },
      errorCode: null,
      errorMessage: null,
    })

    expect(screen.getByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByTestId("details")).toHaveTextContent("my-key")
  })

  it("shows Access Denied with the header on 403", async () => {
    await renderRoute({ keypair: null, errorCode: "FORBIDDEN", errorMessage: "Forbidden" })

    expect(screen.getByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("Access Denied")).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })

  it("shows SSH Key Pair Not Found with the header and back button on 404", async () => {
    await renderRoute({ keypair: null, errorCode: "NOT_FOUND", errorMessage: "Not found" })

    expect(screen.getByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("SSH Key Pair Not Found")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Back to SSH Key Pairs" })).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })

  it("shows a generic error with the header and back button on other failures", async () => {
    await renderRoute({ keypair: null, errorCode: "INTERNAL_SERVER_ERROR", errorMessage: "Nova is unavailable" })

    expect(screen.getByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("Failed to Load SSH Key Pair")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Back to SSH Key Pairs" })).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })
})
