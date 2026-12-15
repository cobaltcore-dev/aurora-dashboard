import { Fragment, type ReactNode } from "react"
import { DescriptionDefinition, DescriptionList, DescriptionTerm, Stack } from "@cloudoperators/juno-ui-components"

export type DetailListItem = {
  id?: string
  label: string | ReactNode
  value: string | number | ReactNode | undefined
  /** false: render the value without the truncating wrapper (e.g. an input group, whose button and focus ring the clip would cut) */
  truncate?: boolean
}

interface TwoColumnDescriptionListProps {
  items: DetailListItem[]
}

// Placeholder shown when a detail value is empty (null, undefined, "", or [])
export const EMPTY_VALUE = "- -"
const EmptyValue = () => <>{EMPTY_VALUE}</>

export const isEmptyValue = (value: DetailListItem["value"]): boolean =>
  value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)

const renderValue = (value: DetailListItem["value"]) => (isEmptyValue(value) ? <EmptyValue /> : value)

// The value cell of a detail list row: truncated text by default, unwrapped when the item opts out
export const DetailValue = ({ value, truncate = true }: Pick<DetailListItem, "value" | "truncate">) =>
  truncate ? <div className="truncate">{renderValue(value)}</div> : <>{renderValue(value)}</>

export const TwoColumnDescriptionList = ({ items }: TwoColumnDescriptionListProps) => {
  const mid = Math.ceil(items.length / 2)
  const firstColumn = items.slice(0, mid)
  const secondColumn = items.slice(mid)

  return (
    // alignment="start": the default stretch would pull the shorter column down to the taller one's height
    <Stack gap="6" alignment="start">
      {/* flex-1 splits the row into equal columns; min-w-0 lets long values truncate instead of widening their column */}
      <DescriptionList alignTerms="right" className="min-w-0 flex-1">
        {firstColumn.map(({ id, label, value, truncate }, index) => (
          <Fragment key={id ?? `left-${index}`}>
            <DescriptionTerm>{label}</DescriptionTerm>
            <DescriptionDefinition>
              <DetailValue value={value} truncate={truncate} />
            </DescriptionDefinition>
          </Fragment>
        ))}
      </DescriptionList>

      <DescriptionList alignTerms="right" className="min-w-0 flex-1">
        {secondColumn.map(({ id, label, value, truncate }, index) => (
          <Fragment key={id ?? `right-${index}`}>
            <DescriptionTerm>{label}</DescriptionTerm>
            <DescriptionDefinition>
              <DetailValue value={value} truncate={truncate} />
            </DescriptionDefinition>
          </Fragment>
        ))}
      </DescriptionList>
    </Stack>
  )
}
