import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'
import { z } from 'zod'

import { Button } from '~/components/designSystem/Button'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { zodMetadataSchema } from '~/formValidation/metadataSchema'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  DEFAULT_VALUES,
  ITEM_METADATA_KEY_MAX_LENGTH,
  ITEM_METADATA_VALUE_MAX_LENGTH,
  type ItemMetadataFormValues,
} from './constants'
import { ItemMetadataDrawerContent } from './ItemMetadataDrawerContent'
import { MetadataRowsLayout } from './MetadataRowsFieldGroup'
import { useDeleteAllMetadataDialog } from './useDeleteAllMetadataDialog'

export { type ItemMetadataFormValues } from './constants'

export const ITEM_METADATA_DRAWER_SAVE_TEST_ID = 'item-metadata-drawer-save'
export const ITEM_METADATA_DRAWER_DELETE_ALL_TEST_ID = 'item-metadata-drawer-delete-all'

const ITEM_METADATA_FORM_ID = 'item-metadata-drawer-form'

const itemMetadataSchema = z.object({
  metadata: zodMetadataSchema(ITEM_METADATA_VALUE_MAX_LENGTH, ITEM_METADATA_KEY_MAX_LENGTH),
})

export type ItemMetadataDrawerCopy = {
  addTitle?: string
  editTitle?: string
  addSubmitLabel?: string
  tableLabel?: string
  keyPlaceholder?: string
  valuePlaceholder?: string
  removeRowTooltip?: string
}

export type OpenItemMetadataDrawerOptions = { appendEmptyRow?: boolean }

export type UseItemMetadataDrawerProps = {
  description: string
  copy?: ItemMetadataDrawerCopy
  layout?: MetadataRowsLayout
  onSave: (values: ItemMetadataFormValues) => void | boolean | Promise<void | boolean>
  onDelete?: () => void | boolean | Promise<void | boolean>
}

type UseItemMetadataDrawerReturn = {
  openDrawer: (values?: ItemMetadataFormValues, opts?: OpenItemMetadataDrawerOptions) => void
}

export const useItemMetadataDrawer = ({
  description,
  copy,
  layout,
  onSave,
  onDelete,
}: UseItemMetadataDrawerProps): UseItemMetadataDrawerReturn => {
  const { translate } = useInternationalization()
  const drawer = useFormDrawer()
  const { openDeleteAllMetadataDialog } = useDeleteAllMetadataDialog()
  const isAddModeRef = useRef(true)
  const focusLastKeyInputRef = useRef(false)

  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: itemMetadataSchema,
    },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(ITEM_METADATA_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value }) => {
      const result = await onSave(value)

      if (result !== false) {
        drawer.close()
      }
    },
  })

  const open = (): void => {
    const isAddMode = isAddModeRef.current
    const title = isAddMode
      ? (copy?.addTitle ?? translate('text_63fcc3218d35b9377840f59b'))
      : (copy?.editTitle ?? translate('text_63fcc3218d35b9377840f59b'))
    const submitLabel = isAddMode
      ? (copy?.addSubmitLabel ?? translate('text_6405cac5c833dcf18cad0196'))
      : translate('text_17295436903260tlyb1gp1i7')
    const showDelete = !isAddMode && !!onDelete

    const handleDelete = (): void =>
      openDeleteAllMetadataDialog({
        onConfirm: async () => {
          const result = await onDelete?.()

          if (result !== false) {
            drawer.close()
          }
        },
      })

    void drawer.open({
      title,
      form: { id: ITEM_METADATA_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: () => form.reset(),
      onEntered: (container) => {
        if (!focusLastKeyInputRef.current) return

        const keyInputs = container.querySelectorAll<HTMLInputElement>('input[id$=".key"]')

        keyInputs[keyInputs.length - 1]?.focus()
      },
      children: (
        <ItemMetadataDrawerContent
          form={form}
          description={description}
          title={title}
          tableLabel={copy?.tableLabel}
          keyPlaceholder={copy?.keyPlaceholder}
          valuePlaceholder={copy?.valuePlaceholder}
          removeRowTooltip={copy?.removeRowTooltip}
          layout={layout}
        />
      ),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={ITEM_METADATA_DRAWER_SAVE_TEST_ID}>
            {submitLabel}
          </form.SubmitButton>
        </form.AppForm>
      ),
      secondaryAction: showDelete ? (
        <Button
          danger
          variant="quaternary"
          data-test={ITEM_METADATA_DRAWER_DELETE_ALL_TEST_ID}
          onClick={handleDelete}
        >
          {translate('text_1784637373017e1som6d92em')}
        </Button>
      ) : undefined,
    })
  }

  const openDrawer = (
    values?: ItemMetadataFormValues,
    opts?: OpenItemMetadataDrawerOptions,
  ): void => {
    isAddModeRef.current = !values?.metadata?.length
    focusLastKeyInputRef.current = isAddModeRef.current || !!opts?.appendEmptyRow

    if (values?.metadata?.length) {
      // "Add" intent appends a ready-to-type empty row; left empty, it
      // fails the required validation on save like any other row.
      const rows = opts?.appendEmptyRow
        ? [...values.metadata, { key: '', value: '' }]
        : values.metadata

      form.reset({ metadata: rows }, { keepDefaultValues: true })
    } else {
      form.reset({ metadata: [{ key: '', value: '' }] }, { keepDefaultValues: true })
    }

    open()
  }

  return { openDrawer }
}
