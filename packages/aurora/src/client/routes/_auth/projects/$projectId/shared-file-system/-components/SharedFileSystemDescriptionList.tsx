import { Fragment } from "react"
import { DescriptionDefinition, DescriptionList, DescriptionTerm } from "@cloudoperators/juno-ui-components"
import {
  EMPTY_VALUE,
  isEmptyValue,
  TwoColumnDescriptionList,
  type DetailListItem,
} from "@/client/components/TwoColumnDescriptionList"

// Guardrails: from 8 rows upward the DescriptionList is laid out in two columns
const TWO_COLUMN_MIN_ROWS = 8

interface SharedFileSystemDescriptionListProps {
  items: DetailListItem[]
}

export const SharedFileSystemDescriptionList = ({ items }: SharedFileSystemDescriptionListProps) => {
  if (items.length >= TWO_COLUMN_MIN_ROWS) return <TwoColumnDescriptionList items={items} />

  return (
    <DescriptionList alignTerms="right">
      {items.map(({ id, label, value }, index) => (
        <Fragment key={id ?? `item-${index}`}>
          <DescriptionTerm>{label}</DescriptionTerm>
          <DescriptionDefinition>
            <div className="truncate">{isEmptyValue(value) ? EMPTY_VALUE : value}</div>
          </DescriptionDefinition>
        </Fragment>
      ))}
    </DescriptionList>
  )
}
