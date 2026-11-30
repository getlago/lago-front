import { MAX_ITEM_METADATA_COUNT } from '~/components/metadata/constants'
import { MetadataInfo } from '~/components/metadata/MetadataInfo'
import { useDeleteAllMetadataDialog } from '~/components/metadata/useDeleteAllMetadataDialog'
import {
  ItemMetadataFormValues,
  useItemMetadataDrawer,
} from '~/components/metadata/useItemMetadataDrawer'
import { PlanDetailsV2Fragment } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAccordionPermissions } from '~/hooks/plans/useAccordionPermissions'
import { useUpdatePlanWithCascade } from '~/hooks/plans/useUpdatePlanWithCascade'

import { SectionAccordion } from '../shared/SectionAccordion'
import { SectionHeader } from '../shared/SectionHeader'
import { PlanDetailsV2SectionId } from '../sidebarSections'

export const ADD_PLAN_METADATA_V2_TEST_ID = 'add-plan-metadata-v2'

type MetadataAccordionProps = {
  plan: PlanDetailsV2Fragment
  isInSubscriptionForm?: boolean
}

export const MetadataAccordion = ({
  plan,
  isInSubscriptionForm = false,
}: MetadataAccordionProps) => {
  const { translate } = useInternationalization()
  const { canCreate, canUpdate, canDelete } = useAccordionPermissions(isInSubscriptionForm)
  const { openDeleteAllMetadataDialog } = useDeleteAllMetadataDialog()

  const metadata = plan.metadata ?? []
  const hasMetadata = metadata.length > 0
  const isAtMaxCount = metadata.length >= MAX_ITEM_METADATA_COUNT

  const { form, applyAndSubmit } = useUpdatePlanWithCascade({
    plan,
    includeAdvancedFields: true,
  })

  const handleSave = (values: ItemMetadataFormValues): Promise<boolean> =>
    applyAndSubmit(() => form.setFieldValue('metadata', values.metadata))

  const handleDelete = (): Promise<boolean> =>
    applyAndSubmit(() => form.setFieldValue('metadata', []))

  const { openDrawer } = useItemMetadataDrawer({
    description: translate('text_1784536360268d9fpetpsrej'),
    onSave: handleSave,
    onDelete: handleDelete,
  })

  // Always open with the existing pairs: the drawer edits the whole metadata
  // map, so an empty start would overwrite the pre-existing entries on save.
  const currentDrawerValues = (): ItemMetadataFormValues => ({
    metadata: metadata.map(({ key, value }) => ({ key, value: value || '' })),
  })

  // "Add" opens with a ready-to-type empty row appended; "Edit" opens as-is.
  const openAddDrawer = (): void => openDrawer(currentDrawerValues(), { appendEmptyRow: true })

  const openEditDrawer = (): void => openDrawer(currentDrawerValues())

  return (
    <section id={PlanDetailsV2SectionId.Metadata} className="flex scroll-mt-12 flex-col gap-6">
      <SectionHeader
        title={translate('text_63fcc3218d35b9377840f59b')}
        description={translate('text_1784536360268d9fpetpsrej')}
        action={{
          label: translate('text_6405cac5c833dcf18cad0196'),
          onClick: () => openAddDrawer(),
          hidden: !canCreate,
          disabled: isAtMaxCount,
          dataTest: ADD_PLAN_METADATA_V2_TEST_ID,
          startIcon: 'plus',
        }}
      />

      {hasMetadata && (
        <SectionAccordion
          icon="brackets"
          title={translate('text_63fcc3218d35b9377840f59b')}
          noContentMargin
          actions={[
            {
              label: translate('text_63e51ef4985f0ebd75c212fc'),
              startIcon: 'pen',
              onClick: () => openEditDrawer(),
              hidden: !canUpdate,
            },
            {
              label: translate('text_1784637373017e1som6d92em'),
              startIcon: 'trash',
              onClick: () => openDeleteAllMetadataDialog({ onConfirm: handleDelete }),
              hidden: !canDelete,
            },
          ]}
        >
          <MetadataInfo metadata={metadata} />
        </SectionAccordion>
      )}
    </section>
  )
}
