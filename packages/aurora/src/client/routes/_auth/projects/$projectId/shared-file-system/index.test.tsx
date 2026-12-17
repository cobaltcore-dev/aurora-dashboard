import { describe, expect, it } from "vitest"
import { isRedirect } from "@tanstack/react-router"
import { Route } from "./index"

type BeforeLoad = (ctx: { params: { projectId: string } }) => unknown

describe("Shared File System scope root (/shared-file-system)", () => {
  it("always redirects to the Shares list, replacing the history entry", () => {
    const beforeLoad = (Route.options as unknown as { beforeLoad: BeforeLoad }).beforeLoad
    let thrown: unknown
    try {
      beforeLoad({ params: { projectId: "proj-1" } })
    } catch (error) {
      thrown = error
    }

    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: unknown }).options).toMatchObject({
      to: "/projects/$projectId/shared-file-system/shares",
      params: { projectId: "proj-1" },
      replace: true,
    })
  })
})
