import { Typography } from '~/components/designSystem/Typography'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import {
  MetadataRowsFieldGroup,
  MetadataRowsLayout,
} from '~/components/metadata/MetadataRowsFieldGroup'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import {
  DEFAULT_VALUES,
  ITEM_METADATA_KEY_MAX_LENGTH,
  ITEM_METADATA_VALUE_MAX_LENGTH,
  MAX_ITEM_METADATA_COUNT,
} from './constants'

export const ADD_ITEM_METADATA_DRAWER_ROW_TEST_ID = 'add-item-metadata-drawer-row'

interface ItemMetadataDrawerContentExtraProps {
  // Owner-specific copy, e.g. "Store custom key-value pairs on this plan."
  description: string
  title: string
  tableLabel?: string
  keyPlaceholder?: string
  valuePlaceholder?: string
  removeRowTooltip?: string
  layout?: MetadataRowsLayout
}

const itemMetadataDrawerContentDefaultProps: ItemMetadataDrawerContentExtraProps = {
  description: '',
  title: '',
}

export const ItemMetadataDrawerContent = withForm({
  defaultValues: DEFAULT_VALUES,
  props: itemMetadataDrawerContentDefaultProps,
  render: function ItemMetadataDrawerContentRender({
    form,
    description,
    title,
    tableLabel,
    keyPlaceholder,
    valuePlaceholder,
    removeRowTooltip,
    layout,
  }) {
    const { translate } = useInternationalization()

    return (
      <CenteredPage.SectionWrapper>
        <CenteredPage.PageTitle title={title} description={description} />

        <CenteredPage.PageSection>
          {!!tableLabel && (
            <Typography variant="subhead1" color="grey700">
              {tableLabel}
            </Typography>
          )}

          <MetadataRowsFieldGroup
            form={form}
            layout={layout}
            fields={{ metadata: 'metadata' }}
            keyMaxLength={ITEM_METADATA_KEY_MAX_LENGTH}
            valueMaxLength={ITEM_METADATA_VALUE_MAX_LENGTH}
            maxCount={MAX_ITEM_METADATA_COUNT}
            keyColumnLabel={translate('text_63fcc3218d35b9377840f5a3')}
            valueColumnLabel={translate('text_63fcc3218d35b9377840f5ab')}
            addRowLabel={translate('text_6405cac5c833dcf18cad0196')}
            addRowDataTest={ADD_ITEM_METADATA_DRAWER_ROW_TEST_ID}
            gridClassName="grid grid-cols-[200px_1fr_24px] gap-x-3 gap-y-6"
            keyPlaceholder={keyPlaceholder}
            valuePlaceholder={valuePlaceholder}
            removeRowTooltip={removeRowTooltip}
          />
        </CenteredPage.PageSection>
      </CenteredPage.SectionWrapper>
    )
  },
})
