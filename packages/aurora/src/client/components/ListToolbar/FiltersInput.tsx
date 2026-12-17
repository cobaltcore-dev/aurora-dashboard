import { useCallback, useState } from "react"
import { useLingui } from "@lingui/react/macro"
import {
  InputGroup,
  ComboBox,
  ComboBoxProps,
  ComboBoxOption,
  SelectOption,
  Select,
  SelectProps,
} from "@cloudoperators/juno-ui-components"
import { cn } from "@/client/utils/cn"
import { Filter, SelectedFilter } from "./types"
import { resolveValueLabel } from "./valueLabels"

export type FiltersInputProps = {
  filters: Filter[]
  onChange: (filter: SelectedFilter) => void
  selectClassName?: string
  comboboxClassName?: string
  comboboxOptionClassName?: string
}

// Filter types whose values are SCREAMING_CASE API constants (e.g. ACTIVE, SHUTOFF) and need CSS sentence-casing in the dropdown.
const STATUS_FILTER_NAMES = ["status", "power_state", "member_status"]

function isEmpty(value: unknown) {
  if (value == null) return true
  if (typeof value === "string" || Array.isArray(value)) return value.length === 0
  if (value instanceof Map || value instanceof Set) return value.size === 0
  if (typeof value === "object") return Object.keys(value).length === 0
  return false
}

export const FiltersInput = ({
  filters,
  onChange,
  selectClassName = "",
  comboboxClassName = "",
  comboboxOptionClassName = "",
}: FiltersInputProps) => {
  const { t } = useLingui()

  const [selectedFilterName, setSelectedFilterName] = useState<string>("")
  const [selectedFilterValue, setSelectedFilterValue] = useState<string>("")

  const selectedFilterDef = filters.find((filter) => filter.filterName === selectedFilterName)
  const filterValues: string[] | undefined = selectedFilterDef?.values?.filter((value) => value)

  const handleValueChange = useCallback(
    (value: string) => {
      setSelectedFilterValue(value)
      if (!isEmpty(selectedFilterName) && !isEmpty(value)) {
        onChange({
          name: selectedFilterName,
          value: value,
        })
      }
      setTimeout(() => {
        setSelectedFilterValue("")
      }, 0)
    },
    [selectedFilterName, setSelectedFilterValue, onChange]
  )

  const getSelectProps = (): SelectProps & { "data-testid"?: string } => ({
    className: cn("w-full sm:min-w-0 sm:flex-1", selectClassName),
    name: "filter",
    "data-testid": "select-filterValue",
    label: t`Filter By`,
    value: selectedFilterName,
    onChange: (value: string | number | string[] | undefined) => {
      setSelectedFilterName(String(value))
    },
  })

  const getComboBoxProps = (): ComboBoxProps & { "data-testid"?: string } => ({
    className: cn("w-full sm:min-w-0 sm:flex-1", comboboxClassName),
    name: "filterValue",
    "data-testid": "combobox-filterValue",
    value: selectedFilterValue,
    disabled: !selectedFilterName,
    onChange: handleValueChange,
  })

  const getOptionClassName = (value: string): string | undefined => {
    // Status-like filters show SCREAMING_CASE values (e.g. ACTIVE, DOWN) — reformat to sentence case via CSS,
    // unless the filter already defines a custom display label for this value.
    if (
      STATUS_FILTER_NAMES.includes(selectedFilterName) &&
      !Object.hasOwn(selectedFilterDef?.valueLabels ?? {}, value)
    ) {
      return "[&>span]:inline-block [&>span]:lowercase [&>span]:first-letter:uppercase"
    }
    // All other filters (e.g. network names) get the caller-supplied class, or nothing if none was passed.
    return comboboxOptionClassName || undefined
  }

  return (
    <InputGroup className="flex w-full flex-col sm:w-auto sm:flex-row sm:items-end">
      <Select {...getSelectProps()}>
        {filters?.map(({ displayName, filterName }) => (
          <SelectOption value={filterName} label={displayName} key={filterName} data-testid={filterName} />
        ))}
      </Select>
      <ComboBox {...getComboBoxProps()}>
        {filterValues?.map((value) => (
          <ComboBoxOption
            value={value}
            key={value}
            label={resolveValueLabel(selectedFilterDef, value)}
            className={getOptionClassName(value)}
            data-testid={value}
          />
        ))}
      </ComboBox>
    </InputGroup>
  )
}
