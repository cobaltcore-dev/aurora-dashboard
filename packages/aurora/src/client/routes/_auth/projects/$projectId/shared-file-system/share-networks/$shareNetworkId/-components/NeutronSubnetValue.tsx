import ClipboardText from "@/client/components/ClipboardText"
import { NameIdCell } from "@/client/components/NameIdCell"

/**
 * A Neutron subnet shown as name + ID when the BFF resolved the name, and as its copyable ID otherwise.
 * Not linked: the Networks scope has no standalone subnet route.
 */
export function NeutronSubnetValue({ id, name }: { id: string; name?: string | null }) {
  if (name?.trim()) return <NameIdCell name={name} id={id} />
  return <ClipboardText text={id} className="wrap-anywhere" />
}
