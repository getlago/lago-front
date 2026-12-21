import { Typography } from '~/components/designSystem/Typography'
import { escapeFilterLabel, unescapeFilterLabel } from '~/components/Filters/graphql/utils'
import { filterDataInlineSeparator } from '~/components/Filters/presentation/types'
import { ComboboxItem } from '~/components/form'

type ExternalIdItem = {
  externalId: string
  customer: { displayName: string }
}

const buildOption = (externalId: string, label: string) => ({
  label,
  labelNode: (
    <ComboboxItem>
      <Typography variant="body" color="grey700" noWrap>
        {label}
      </Typography>
    </ComboboxItem>
  ),
  value: `${externalId}${filterDataInlineSeparator}${escapeFilterLabel(label)}`,
})

// One external id can name several records over time (a replaced contract, a subscription
// upgraded to a new plan), and the filter reads them all, so each id is listed once.
export const buildExternalIdComboboxData = (items: ExternalIdItem[], value?: string) => {
  const [selectedExternalId, selectedLabel] = value?.split(filterDataInlineSeparator) || []
  const seen = new Set<string>(selectedExternalId ? [selectedExternalId] : [])

  const options = items.flatMap((item) => {
    if (seen.has(item.externalId)) return []
    seen.add(item.externalId)

    const label = [item.externalId, item.customer.displayName].filter(Boolean).join(' - ')

    return [buildOption(item.externalId, label)]
  })

  if (!value || !selectedExternalId) return options

  // Also covers a raw id, stored while the filter was a text input.
  const selectedOption = buildOption(
    selectedExternalId,
    unescapeFilterLabel(selectedLabel || selectedExternalId),
  )

  return [{ ...selectedOption, value }, ...options]
}
