import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { useRedirectWhenUnrelated } from "./useRedirectWhenUnrelated"

describe("useRedirectWhenUnrelated", () => {
  it("waits while the relation is unknown", () => {
    const redirect = vi.fn()
    renderHook(() => useRedirectWhenUnrelated(undefined, redirect))
    expect(redirect).not.toHaveBeenCalled()
  })

  it("stays when the child belongs to the parent", () => {
    const redirect = vi.fn()
    renderHook(() => useRedirectWhenUnrelated(false, redirect))
    expect(redirect).not.toHaveBeenCalled()
  })

  it("leaves once the data shows the child is unrelated", () => {
    const redirect = vi.fn()
    const { rerender } = renderHook(({ unrelated }) => useRedirectWhenUnrelated(unrelated, redirect), {
      initialProps: { unrelated: undefined as boolean | undefined },
    })
    rerender({ unrelated: true })
    rerender({ unrelated: true })
    expect(redirect).toHaveBeenCalledOnce()
  })
})
