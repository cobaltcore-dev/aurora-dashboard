import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TRPCClientError } from "@trpc/client"
import { observable } from "@trpc/server/observable"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import type { AuroraRouter } from "@/server/routers"
import type { Keypair } from "@/server/Compute/types/keypair"
import { Route } from "./index"

const h = vi.hoisted(() => ({
  keypairs: vi.fn<(input: unknown) => Promise<Keypair[]>>(),
  permissions: vi.fn<(input: unknown) => Promise<boolean[]>>(),
}))

vi.mock("@/client/trpcClient", async () => {
  const { createTRPCReact } = await import("@trpc/react-query")
  return { trpcReact: createTRPCReact<AuroraRouter>() }
})
vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))
vi.mock("./-components/KeypairListContainer", () => ({
  KeypairListContainer: ({ keypairs }: { keypairs: Keypair[] }) => (
    <p>{keypairs.map((keypair) => keypair.name).join(", ")}</p>
  ),
}))

let queryClient: QueryClient

async function renderRoute() {
  const RouteComponent = Route.options.component
  if (!RouteComponent) throw new Error("Keypairs route component is missing")

  const client = trpcReact.createClient({
    links: [
      () =>
        ({ op }) =>
          observable((observer) => {
            const request = op.path === "compute.keypairs.list" ? h.keypairs(op.input) : h.permissions(op.input)
            request.then(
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

describe("Keypairs suspense queries", () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.spyOn(Route, "useParams").mockReturnValue({ projectId: "test-project-id" })
    queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
    h.keypairs.mockResolvedValue([{ name: "test-keypair" }])
    h.permissions.mockResolvedValue([true, true])
  })

  afterEach(() => {
    cleanup()
    queryClient.clear()
    vi.restoreAllMocks()
  })

  it("renders the data beneath the header and scopes both requests to the project", async () => {
    await renderRoute()

    expect(await screen.findByText("test-keypair")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "SSH Key Pairs" })).toBeInTheDocument()
    expect(h.keypairs).toHaveBeenCalledWith({ project_id: "test-project-id" })
    expect(h.permissions).toHaveBeenCalledWith({
      project_id: "test-project-id",
      permission: ["keypairs:list", "keypairs:show"],
    })
  })

  it("starts both queries in parallel and keeps the list hidden while permissions load", async () => {
    let resolvePermissions: (value: boolean[]) => void = () => {
      throw new Error("Permissions request has not started")
    }
    h.permissions.mockReturnValue(
      new Promise<boolean[]>((resolve) => {
        resolvePermissions = resolve
      })
    )
    await renderRoute()

    expect(h.keypairs).toHaveBeenCalledTimes(1)
    expect(h.permissions).toHaveBeenCalledTimes(1)
    expect(screen.getByText("Loading SSH Key Pairs...")).toBeInTheDocument()
    expect(screen.queryByText("test-keypair")).not.toBeInTheDocument()

    await act(async () => resolvePermissions([true, true]))
    expect(await screen.findByText("test-keypair")).toBeInTheDocument()
  })

  it("shows Access Denied instead of the list when permission is false", async () => {
    h.permissions.mockResolvedValue([false, false])
    await renderRoute()

    expect(await screen.findByText("Access Denied")).toBeInTheDocument()
    expect(screen.queryByText("test-keypair")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument()
  })

  it("shows Access Denied through the route boundary for a 403 response", async () => {
    h.keypairs.mockRejectedValue(
      new TRPCClientError<AuroraRouter>("Nova denied access", {
        result: {
          error: {
            code: -32003,
            message: "Nova denied access",
            data: { code: "FORBIDDEN", httpStatus: 403 },
          },
        },
      })
    )
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    await renderRoute()

    expect(await screen.findByText("Access Denied")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "SSH Key Pairs" })).toBeInTheDocument()
    expect(screen.queryByText("test-keypair")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument()
  })

  it.each(["keypairs", "permissions"] as const)(
    "retries a failed %s request instead of rethrowing its cached error",
    async (request) => {
      h[request].mockRejectedValue(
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
      await renderRoute()

      expect(await screen.findByRole("alert")).toHaveTextContent("Nova is unavailable")
      expect(h[request]).toHaveBeenCalledTimes(1)
      expect(screen.getByRole("heading", { name: "SSH Key Pairs" })).toBeInTheDocument()

      h.keypairs.mockResolvedValue([{ name: "test-keypair" }])
      h.permissions.mockResolvedValue([true, true])
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Retry" }))
      })

      expect(await screen.findByText("test-keypair")).toBeInTheDocument()
      await waitFor(() => expect(h[request]).toHaveBeenCalledTimes(2))
    }
  )
})
