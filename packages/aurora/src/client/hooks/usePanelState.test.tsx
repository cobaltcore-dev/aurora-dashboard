import { describe, it, expect, vi, afterEach } from "vitest"
import { useState } from "react"
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import { Panel, PanelBody, PortalProvider } from "@cloudoperators/juno-ui-components"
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

describe("usePanelFocus with Juno Panel", () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  let setOpenExternal: (open: boolean) => void = () => {}

  function Host({ initialOpen = false }: { initialOpen?: boolean }) {
    const [open, setOpen] = useState(initialOpen)
    setOpenExternal = setOpen
    const ref = usePanelFocus(open)
    return (
      <>
        <button onClick={() => setOpen((o) => !o)}>trigger</button>
        <Panel opened={open} heading="Panel">
          <PanelBody>
            {open && (
              <div ref={ref} tabIndex={-1} data-testid="panel-focus">
                content
              </div>
            )}
          </PanelBody>
        </Panel>
      </>
    )
  }

  const renderClosedPastFirstMount = () => {
    vi.useFakeTimers()
    const result = render(<Host />, { wrapper: PortalProvider })
    act(() => {
      vi.advanceTimersByTime(600)
    })
    vi.useRealTimers()
    return result
  }

  const isPanelHidden = () => document.querySelector(".juno-panel")?.classList.contains("jn:invisible")

  it("moves focus only after the Panel is visible on click-to-open", async () => {
    renderClosedPastFirstMount()
    expect(isPanelHidden()).toBe(true)

    const hiddenAtFocus: (boolean | undefined)[] = []
    const originalFocus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
      if (this.dataset.testid === "panel-focus") hiddenAtFocus.push(isPanelHidden())
      originalFocus.call(this, options)
    })

    screen.getByText("trigger").focus()
    fireEvent.click(screen.getByText("trigger"))

    await waitFor(() => expect(screen.getByTestId("panel-focus")).toHaveFocus())
    expect(hiddenAtFocus.length).toBeGreaterThan(0)
    expect(hiddenAtFocus.every((hidden) => hidden === false)).toBe(true)
  })

  it("returns focus to the trigger on close", async () => {
    renderClosedPastFirstMount()
    screen.getByText("trigger").focus()
    fireEvent.click(screen.getByText("trigger"))
    await waitFor(() => expect(screen.getByTestId("panel-focus")).toHaveFocus())

    fireEvent.click(screen.getByText("trigger"))
    await waitFor(() => expect(screen.getByText("trigger")).toHaveFocus())
  })

  it("focuses at once when the Panel mounts open (direct link)", () => {
    // Juno's usePortalRef is null on a Panel's first render, so the Panel is re-portalled (and its content
    // remounted) right after mounting; assert the immediate focus() call, not the final focus owner.
    const focusedWhileHidden: (boolean | undefined)[] = []
    const originalFocus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
      if (this.dataset.testid === "panel-focus") focusedWhileHidden.push(isPanelHidden())
      originalFocus.call(this, options)
    })
    render(<Host initialOpen />, { wrapper: PortalProvider })
    expect(focusedWhileHidden).toEqual([false])
  })

  it("disconnects when closed before the Panel became visible", () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    class FakeMutationObserver {
      observe = observe
      disconnect = disconnect
      takeRecords = () => []
    }
    vi.stubGlobal("MutationObserver", FakeMutationObserver)

    renderClosedPastFirstMount()
    const trigger = screen.getByText("trigger")
    trigger.focus()

    const focusedWrapper: HTMLElement[] = []
    const originalFocus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
      if (this.dataset.testid === "panel-focus") focusedWrapper.push(this)
      originalFocus.call(this, options)
    })

    act(() => setOpenExternal(true))
    expect(observe).toHaveBeenCalledWith(document.querySelector(".juno-panel"), expect.anything())
    expect(focusedWrapper).toHaveLength(0)

    act(() => setOpenExternal(false))
    expect(disconnect).toHaveBeenCalled()
    expect(focusedWrapper).toHaveLength(0)
    expect(trigger).toHaveFocus()
  })
})
