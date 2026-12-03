import { gql } from '@apollo/client'
import { ReactNode } from 'react'

import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { addToast, onNetworkError } from '~/core/apolloClient'
import {
  DeleteBillableMetricDialogFragment,
  useDeleteBillableMetricMutation,
  useGetBillableMetricToDeleteQuery,
} from '~/generated/graphql'
import { TranslateFunc, useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm, withForm } from '~/hooks/forms/useAppform'

gql`
  fragment DeleteBillableMetricDialog on BillableMetric {
    id
    name
    hasDraftInvoices
    hasActiveSubscriptions
  }

  query getBillableMetricToDelete($id: ID!) {
    billableMetric(id: $id) {
      ...DeleteBillableMetricDialog
    }
  }

  mutation deleteBillableMetric($input: DestroyBillableMetricInput!) {
    destroyBillableMetric(input: $input) {
      id
    }
  }
`

export const DELETE_BILLABLE_METRIC_SUBMIT_BUTTON_TEST_ID = 'delete-billable-metric-submit-button'
const DELETE_BILLABLE_METRIC_FORM_ID = 'delete-billable-metric-form'

const deleteBillableMetricFormDefaultValues = { billableMetricId: '' }

type DeleteBillableMetricDialogProps = {
  billableMetric: { id: string; name: string }
  callback?: () => void
}

const buildDescription = (
  translate: TranslateFunc,
  billableMetric: DeleteBillableMetricDialogFragment,
): string => {
  const { hasDraftInvoices, hasActiveSubscriptions } = billableMetric

  if (!hasDraftInvoices && !hasActiveSubscriptions) {
    return translate('text_6256f824b6368e01153caa49')
  }

  const usedObjects =
    hasDraftInvoices && hasActiveSubscriptions
      ? {
          usedObject1: translate('text_63c842ee2cd5dfeb173c2726'),
          usedObject2: translate('text_63c8431193e8aca80f14cced'),
        }
      : {
          usedObject1: hasActiveSubscriptions
            ? translate('text_63c842ee2cd5dfeb173c2726')
            : translate('text_63c8431193e8aca80f14cced'),
        }

  return translate(
    'text_63c842d84a91637c3acf0395',
    usedObjects,
    hasDraftInvoices && hasActiveSubscriptions ? 2 : 0,
  )
}

// The description and the submit button share this query: Apollo sends one request.
const useBillableMetricToDelete = (
  billableMetricId: string,
): ReturnType<typeof useGetBillableMetricToDeleteQuery> =>
  useGetBillableMetricToDeleteQuery({
    variables: { id: billableMetricId },
    fetchPolicy: 'network-only',
    context: { silentError: true },
  })

const DeleteBillableMetricDialogDescription = ({
  billableMetricId,
}: {
  billableMetricId: string
}): ReactNode => {
  const { translate } = useInternationalization()
  const { data, loading } = useBillableMetricToDelete(billableMetricId)

  if (loading && !data) {
    return <Skeleton variant="text" />
  }

  if (!data?.billableMetric) {
    return <Typography color="danger600">{translate('text_62b31e1f6a5b8b1b745ece48')}</Typography>
  }

  return buildDescription(translate, data.billableMetric)
}

const DeleteBillableMetricSubmitButton = withForm({
  defaultValues: deleteBillableMetricFormDefaultValues,
  props: { billableMetricId: '' },
  render: function Render({ form, billableMetricId }) {
    const { translate } = useInternationalization()
    const { data, loading } = useBillableMetricToDelete(billableMetricId)

    return (
      <form.AppForm>
        <form.SubmitButton
          danger
          disabled={loading || !data?.billableMetric}
          dataTest={DELETE_BILLABLE_METRIC_SUBMIT_BUTTON_TEST_ID}
        >
          {translate('text_6256f824b6368e01153caa4d')}
        </form.SubmitButton>
      </form.AppForm>
    )
  },
})

type UseDeleteBillableMetricDialogReturn = {
  openDeleteBillableMetricDialog: (props: DeleteBillableMetricDialogProps) => void
}

export const useDeleteBillableMetricDialog = (): UseDeleteBillableMetricDialogReturn => {
  const formDialog = useFormDialog()
  const { translate } = useInternationalization()

  const [deleteBillableMetric] = useDeleteBillableMetricMutation({
    refetchQueries: ['billableMetrics'],
  })

  const form = useAppForm({
    defaultValues: deleteBillableMetricFormDefaultValues,
    onSubmit: async ({ value }) => {
      const result = await deleteBillableMetric({
        variables: { input: { id: value.billableMetricId } },
      })

      if (!result.data?.destroyBillableMetric) {
        throw new Error('Billable metric not deleted')
      }
    },
  })

  const openDeleteBillableMetricDialog = ({
    billableMetric,
    callback,
  }: DeleteBillableMetricDialogProps): void => {
    const { id, name } = billableMetric

    form.reset({ billableMetricId: id }, { keepDefaultValues: true })

    void formDialog
      .open({
        title: translate('text_6256f824b6368e01153caa47', { billableMetricName: name }),
        description: <DeleteBillableMetricDialogDescription billableMetricId={id} />,
        mainAction: <DeleteBillableMetricSubmitButton form={form} billableMetricId={id} />,
        closeOnError: false,
        onError: onNetworkError,
        form: dialogFormProps(DELETE_BILLABLE_METRIC_FORM_ID, form),
      })
      .then((response) => {
        if (response.reason !== 'success') return

        addToast({ message: translate('text_6256f9f1184d3301290c7299'), severity: 'success' })
        callback?.()
      })
  }

  return { openDeleteBillableMetricDialog }
}
