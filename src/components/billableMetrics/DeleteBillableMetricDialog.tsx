import { gql } from '@apollo/client'
import { ReactNode } from 'react'

import { Button } from '~/components/designSystem/Button'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import {
  DeleteBillableMetricDialogFragment,
  useDeleteBillableMetricMutation,
  useGetBillableMetricToDeleteQuery,
} from '~/generated/graphql'
import { TranslateFunc, useInternationalization } from '~/hooks/core/useInternationalization'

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

const DeleteBillableMetricSubmitButton = ({
  billableMetricId,
}: {
  billableMetricId: string
}): ReactNode => {
  const { translate } = useInternationalization()
  const { data, loading } = useBillableMetricToDelete(billableMetricId)

  return (
    <Button
      danger
      type="submit"
      disabled={loading || !data?.billableMetric}
      data-test={DELETE_BILLABLE_METRIC_SUBMIT_BUTTON_TEST_ID}
    >
      {translate('text_6256f824b6368e01153caa4d')}
    </Button>
  )
}

type UseDeleteBillableMetricDialogReturn = {
  openDeleteBillableMetricDialog: (props: DeleteBillableMetricDialogProps) => void
}

export const useDeleteBillableMetricDialog = (): UseDeleteBillableMetricDialogReturn => {
  const formDialog = useFormDialog()
  const { translate } = useInternationalization()

  const [deleteBillableMetric] = useDeleteBillableMetricMutation({
    refetchQueries: ['billableMetrics'],
  })

  const openDeleteBillableMetricDialog = ({
    billableMetric,
    callback,
  }: DeleteBillableMetricDialogProps): void => {
    const { id, name } = billableMetric

    void formDialog.open({
      title: translate('text_6256f824b6368e01153caa47', { billableMetricName: name }),
      description: <DeleteBillableMetricDialogDescription billableMetricId={id} />,
      mainAction: <DeleteBillableMetricSubmitButton billableMetricId={id} />,
      closeOnError: false,
      onError: () =>
        addToast({ severity: 'danger', translateKey: 'text_62b31e1f6a5b8b1b745ece48' }),
      form: {
        id: DELETE_BILLABLE_METRIC_FORM_ID,
        submit: async () => {
          const result = await deleteBillableMetric({ variables: { input: { id } } })

          if (!result.data?.destroyBillableMetric) return

          addToast({ message: translate('text_6256f9f1184d3301290c7299'), severity: 'success' })
          callback?.()
        },
      },
    })
  }

  return { openDeleteBillableMetricDialog }
}
