import { useCallback, useEffect, useMemo, useRef, type RefObject } from "react"

export type PanelSearchParams<K extends string> = { panel?: K; id?: string }
export type OpenedPanel<K extends string> = { kind: K; id: string }

/**
 * Parses the `panel` + `id` search params for a route's `validateSearch`. Returns both only when
 * `panel` is one of `kinds` and `id` is a non-blank string, so a half-set URL never opens an empty Panel.
 */
export function parsePanelSearch<K extends string>(
  search: Record<string, unknown>,
  kinds: readonly K[]
): PanelSearchParams<K> {
  const { panel, id } = search
  const trimmedId = typeof id === "string" ? id.trim() : ""
  if (typeof panel === "string" && (kinds as readonly string[]).includes(panel) && trimmedId) {
    return { panel: panel as K, id: trimmedId }
  }
  return { panel: undefined, id: undefined }
}

/**
 * Turns a route's `{ panel, id }` search params into Panel state (URL-1: the opened Panel lives in the URL,
 * so it survives a reload and is shareable). The route owns navigation through `onChange`, with its typed
 * `navigate`, exactly as it does for `tab`.
 */
export function usePanelState<K extends string>({
  panel,
  id,
  onChange,
}: PanelSearchParams<K> & { onChange: (next: PanelSearchParams<K>) => void }) {
  const openedPanel = useMemo<OpenedPanel<K> | undefined>(
    () => (panel && id ? { kind: panel, id } : undefined),
    [panel, id]
  )

  const openPanel = useCallback((kind: K, panelId: string) => onChange({ panel: kind, id: panelId }), [onChange])
  const closePanel = useCallback(() => onChange({ panel: undefined, id: undefined }), [onChange])

  return { openedPanel, openPanel, closePanel }
}

// Juno `Panel` 9.12.0 copies its `opened` prop into internal state in its own effect, so on click-to-open it still
// carries `jn:invisible` (visibility:hidden, focus() is ignored) in the commit where our effect runs. This is the
// 9.12.0 source, not documented API; the usePanelFocus test with the real Panel pins it.
const JUNO_PANEL_SELECTOR = ".juno-panel"
const JUNO_PANEL_HIDDEN_CLASS = "jn:invisible"

/**
 * Juno `Panel` manages no focus itself and becomes visible one render after `opened` turns true. Put the returned
 * ref on a `tabIndex={-1}` wrapper inside the Panel body: focus moves there once the Panel has lost `jn:invisible`
 * (at once when it is already visible, e.g. a direct link) and returns to the previously focused element on close.
 */
export function usePanelFocus(isOpen: boolean): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement | null>(null)
  const previousRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const active = document.activeElement
    previousRef.current = active instanceof HTMLElement && active !== document.body ? active : null

    const target = ref.current
    const panel = target?.closest(JUNO_PANEL_SELECTOR)
    const focusTarget = () => target?.focus({ preventScroll: true })
    let observer: MutationObserver | undefined

    if (!panel || !panel.classList.contains(JUNO_PANEL_HIDDEN_CLASS)) {
      focusTarget()
    } else {
      observer = new MutationObserver(() => {
        if (panel.classList.contains(JUNO_PANEL_HIDDEN_CLASS)) return
        observer?.disconnect()
        focusTarget()
      })
      observer.observe(panel, { attributes: true, attributeFilter: ["class"] })
    }

    return () => {
      observer?.disconnect()
      const previous = previousRef.current
      previousRef.current = null
      if (previous?.isConnected) previous.focus()
    }
  }, [isOpen])

  return ref
}
