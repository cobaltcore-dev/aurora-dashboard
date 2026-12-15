import { Fragment } from "react"
import { DescriptionDefinition, DescriptionList, DescriptionTerm } from "@cloudoperators/juno-ui-components"
import {
  DetailValue,
  TwoColumnDescriptionList,
  type DetailListItem,
} from "@/client/components/TwoColumnDescriptionList"

// Guardrails: from 8 rows upward the DescriptionList is laid out in two columns
const TWO_COLUMN_MIN_ROWS = 8

interface SharedFileSystemDescriptionListProps {
  items: DetailListItem[]
  /** Panels only: one column at any row count (user decision, departs from DETAIL-2) */
  singleColumn?: boolean
}

export const SharedFileSystemDescriptionList = ({
  items,
  singleColumn = false,
}: SharedFileSystemDescriptionListProps) => {
  if (!singleColumn && items.length >= TWO_COLUMN_MIN_ROWS) return <TwoColumnDescriptionList items={items} />

  return (
    <DescriptionList alignTerms="right">
      {items.map(({ id, label, value, truncate }, index) => (
        <Fragment key={id ?? `item-${index}`}>
          <DescriptionTerm>{label}</DescriptionTerm>
          <DescriptionDefinition>
            <DetailValue value={value} truncate={truncate} />
          </DescriptionDefinition>
        </Fragment>
      ))}
    </DescriptionList>
  )
}
