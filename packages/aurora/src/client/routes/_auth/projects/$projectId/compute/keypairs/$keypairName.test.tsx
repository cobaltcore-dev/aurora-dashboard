import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TRPCClientError } from "@trpc/client"
import { observable } from "@trpc/server/observable"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import type { AuroraRouter } from "@/server/routers"
import type { Keypair } from "@/server/Compute/types/keypair"
import { Route } from "./$keypairName"

const h = vi.hoisted(() => ({
  getByName: vi.fn<(input: unknown) => Promise<Keypair>>(),
}))

vi.mock("@/client/trpcClient", async () => {
  const { createTRPCReact } = await import("@trpc/react-query")
  return { trpcReact: createTRPCReact<AuroraRouter>() }
})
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

let queryClient: QueryClient

async function renderRoute(keypairName = "my-key") {
  const RouteComponent = Route.options.component
  if (!RouteComponent) throw new Error("Detail route component is missing")

  vi.spyOn(Route, "useParams").mockReturnValue({ projectId: "test-project", keypairName })

  const client = trpcReact.createClient({
    links: [
      () =>
        ({ op }) =>
          observable((observer) => {
            h.getByName(op.input).then(
              (data) => {
                observer.next({ result: { data } })
                observer.complete()
              },
              (error) => observer.error(TRPCClientError.from(error))
            )
          }),
    ],
  })

  await act(async () => {
    render(
      <I18nProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <trpcReact.Provider client={client} queryClient={queryClient}>
            <RouteComponent />
          </trpcReact.Provider>
        </QueryClientProvider>
      </I18nProvider>
    )
  })
}

describe("Keypair detail route", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
    vi.restoreAllMocks()
  })

  it("shows loading state with the header while the query is pending", async () => {
    h.getByName.mockReturnValue(new Promise(() => {})) // never resolves
    await renderRoute("my-key")

    expect(screen.getByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("Loading SSH Key Pair...")).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })

  it("renders the header and detail view on success", async () => {
    h.getByName.mockResolvedValue({ name: "my-key", fingerprint: "aa:bb", type: "ssh" })
    await renderRoute("my-key")

    expect(await screen.findByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByTestId("details")).toHaveTextContent("my-key")
  })

  it("shows Access Denied with the header on 403", async () => {
    h.getByName.mockRejectedValue(
      new TRPCClientError<AuroraRouter>("Forbidden", {
        result: {
          error: { code: -32003, message: "Forbidden", data: { code: "FORBIDDEN", httpStatus: 403 } },
        },
      })
    )
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    await renderRoute("my-key")

    expect(await screen.findByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("Access Denied")).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })

  it("shows SSH Key Pair Not Found with the header and back button on 404", async () => {
    h.getByName.mockRejectedValue(
      new TRPCClientError<AuroraRouter>("Not found", {
        result: {
          error: { code: -32004, message: "Not found", data: { code: "NOT_FOUND", httpStatus: 404 } },
        },
      })
    )
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    await renderRoute("my-key")

    expect(await screen.findByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("SSH Key Pair Not Found")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Back to SSH Key Pairs" })).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })

  it("shows a generic error with the header and back button on other failures", async () => {
    h.getByName.mockRejectedValue(
      new TRPCClientError<AuroraRouter>("Nova is unavailable", {
        result: {
          error: {
            code: -32603,
            message: "Nova is unavailable",
            data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 },
          },
        },
      })
    )
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    await renderRoute("my-key")

    expect(await screen.findByRole("heading", { name: "my-key" })).toBeInTheDocument()
    expect(screen.getByText("Failed to Load SSH Key Pair")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Back to SSH Key Pairs" })).toBeInTheDocument()
    expect(screen.queryByTestId("details")).not.toBeInTheDocument()
  })
})
