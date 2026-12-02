import { describe, expect, it, vi } from "vitest"
import { isRedirect } from "@tanstack/react-router"
import { Route } from "./index"

type BeforeLoad = (ctx: {
  params: { projectId: string }
  context: { trpcClient: { sharedFileSystem: { canUser: { query: ReturnType<typeof vi.fn> } } } }
}) => Promise<unknown>

const run = async (query: ReturnType<typeof vi.fn>) => {
  const beforeLoad = (Route.options as unknown as { beforeLoad: BeforeLoad }).beforeLoad
  let thrown: unknown
  try {
    await beforeLoad({
      params: { projectId: "proj-1" },
      context: { trpcClient: { sharedFileSystem: { canUser: { query } } } },
    })
  } catch (error) {
    thrown = error
  }
  return thrown
}

describe("Shared File System scope root (/shared-file-system)", () => {
  it.each([
    [[true, true, true], "shares"],
    [[false, true, true], "share-networks"],
    [[false, false, true], "security-services"],
    [[false, false, false], "shares"],
  ])("with list permissions %j redirects to %s, replacing the history entry", async (permissions, tab) => {
    const query = vi.fn().mockResolvedValue(permissions)

    const thrown = await run(query)

    expect(query).toHaveBeenCalledWith({
      project_id: "proj-1",
      permission: [
        "shared-file-system:shares:list",
        "shared-file-system:share_networks:list",
        "shared-file-system:security_services:list",
      ],
    })
    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: unknown }).options).toMatchObject({
      to: `/projects/$projectId/shared-file-system/${tab}`,
      params: { projectId: "proj-1" },
      replace: true,
    })
  })

  it("falls back to the Shares list when the permission check fails", async () => {
    const thrown = await run(vi.fn().mockRejectedValue(new Error("boom")))

    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: unknown }).options).toMatchObject({
      to: "/projects/$projectId/shared-file-system/shares",
      params: { projectId: "proj-1" },
      replace: true,
    })
  })
})
