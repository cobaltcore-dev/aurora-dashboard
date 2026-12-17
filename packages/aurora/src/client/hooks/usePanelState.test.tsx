import { describe, it, expect, vi } from "vitest"
import { renderHook } from "@testing-library/react"
import { parsePanelSearch, usePanelState } from "./usePanelState"

const KINDS = ["a", "b"] as const

describe("parsePanelSearch", () => {
  it("returns a valid pair", () => {
    expect(parsePanelSearch({ panel: "a", id: "x1" }, KINDS)).toEqual({ panel: "a", id: "x1" })
  })

  it("returns the trimmed id", () => {
    expect(parsePanelSearch({ panel: "b", id: "  x1 " }, KINDS)).toEqual({ panel: "b", id: "x1" })
  })

  it("rejects an unknown kind", () => {
    expect(parsePanelSearch({ panel: "z", id: "x1" }, KINDS)).toEqual({ panel: undefined, id: undefined })
  })

  it.each([
    [{ panel: "a" }],
    [{ panel: "a", id: "" }],
    [{ panel: "a", id: "   " }],
    [{ panel: "a", id: 3 }],
    [{ id: "x" }],
  ])("rejects a half-set pair %j", (search) => {
    expect(parsePanelSearch(search, KINDS)).toEqual({ panel: undefined, id: undefined })
  })
})

describe("usePanelState", () => {
  it("is closed without params", () => {
    const { result } = renderHook(() => usePanelState({ onChange: vi.fn() }))
    expect(result.current.openedPanel).toBeUndefined()
  })

  it("exposes the opened panel", () => {
    const { result } = renderHook(() => usePanelState({ panel: "a", id: "x", onChange: vi.fn() }))
    expect(result.current.openedPanel).toEqual({ kind: "a", id: "x" })
  })

  it("calls onChange when opening and closing", () => {
    const onChange = vi.fn()
    const { result } = renderHook(() => usePanelState<"a">({ onChange }))
    result.current.openPanel("a", "x")
    expect(onChange).toHaveBeenLastCalledWith({ panel: "a", id: "x" })
    result.current.closePanel()
    expect(onChange).toHaveBeenLastCalledWith({ panel: undefined, id: undefined })
  })
})
