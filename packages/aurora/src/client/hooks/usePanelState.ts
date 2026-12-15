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

/**
 * Juno `Panel` manages no focus itself. Put the returned ref on a `tabIndex={-1}` wrapper inside the Panel body:
 * focus moves there when the Panel opens and returns to the previously focused element when it closes.
 */
export function usePanelFocus(isOpen: boolean): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement | null>(null)
  const previousRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const active = document.activeElement
    previousRef.current = active instanceof HTMLElement && active !== document.body ? active : null
    ref.current?.focus({ preventScroll: true })

    return () => {
      const previous = previousRef.current
      previousRef.current = null
      if (previous?.isConnected) previous.focus()
    }
  }, [isOpen])

  return ref
}
