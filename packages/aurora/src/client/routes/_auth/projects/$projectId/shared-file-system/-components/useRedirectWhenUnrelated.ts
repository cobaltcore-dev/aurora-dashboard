import { useEffect, useRef } from "react"

/**
 * Nested SFS addresses (a share network under a share, a security service under a share network)
 * and Panel URLs (`?panel=snapshot&id=…` on a share page) encode the path the user came by, and anyone can type any
 * combination of IDs into them. Once the data shows the child does not belong to the parent,
 * leave for the child's canonical address so the breadcrumb or Panel never pairs unrelated resources.
 *
 * `isUnrelated` is `undefined` while the relation is still unknown (data loading or failed).
 */
export function useRedirectWhenUnrelated(isUnrelated: boolean | undefined, redirectToCanonical: () => void) {
  const redirectRef = useRef(redirectToCanonical)
  redirectRef.current = redirectToCanonical

  useEffect(() => {
    if (isUnrelated) redirectRef.current()
  }, [isUnrelated])
}
