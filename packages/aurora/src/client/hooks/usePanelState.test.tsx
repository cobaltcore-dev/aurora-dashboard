import { describe, it, expect, vi } from "vitest"
import { render, renderHook, screen } from "@testing-library/react"
import { parsePanelSearch, usePanelState, usePanelFocus } from "./usePanelState"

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

describe("usePanelFocus", () => {
  function Harness({ open, item = "1" }: { open: boolean; item?: string }) {
    const ref = usePanelFocus(open)
    return (
      <div>
        <button>trigger</button>
        {open && (
          <div ref={ref} tabIndex={-1} data-testid="panel" data-item={item}>
            content
          </div>
        )}
      </div>
    )
  }

  it("focuses the wrapper on open and returns focus to the previous element on close", () => {
    const { rerender } = render(<Harness open={false} />)
    screen.getByText("trigger").focus()
    rerender(<Harness open />)
    expect(screen.getByTestId("panel")).toHaveFocus()
    rerender(<Harness open={false} />)
    expect(screen.getByText("trigger")).toHaveFocus()
  })

  it("focuses the wrapper on first render when deep-linked", () => {
    render(<Harness open />)
    expect(screen.getByTestId("panel")).toHaveFocus()
  })

  it("does not return focus when nothing had focus before opening", () => {
    const { rerender } = render(<Harness open={false} />)
    rerender(<Harness open />)
    rerender(<Harness open={false} />)
    expect(screen.getByText("trigger")).not.toHaveFocus()
  })

  it("does not return focus to an element that was removed", () => {
    const Removable = ({ open, showTrigger }: { open: boolean; showTrigger: boolean }) => {
      const ref = usePanelFocus(open)
      return (
        <div>
          {showTrigger && <button>trigger</button>}
          <button>other</button>
          {open && <div ref={ref} tabIndex={-1} />}
        </div>
      )
    }
    const { rerender } = render(<Removable open={false} showTrigger />)
    screen.getByText("trigger").focus()
    rerender(<Removable open showTrigger />)
    rerender(<Removable open showTrigger={false} />)
    rerender(<Removable open={false} showTrigger={false} />)
    expect(screen.getByText("other")).not.toHaveFocus()
  })

  it("does not move focus when only the open item changes", () => {
    const { rerender } = render(<Harness open item="1" />)
    screen.getByTestId("panel").focus()
    const other = document.createElement("button")
    document.body.appendChild(other)
    other.focus()
    rerender(<Harness open item="2" />)
    expect(other).toHaveFocus()
    other.remove()
  })
})
