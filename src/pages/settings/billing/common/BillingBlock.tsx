import { ReactNode } from 'react'

import { Alert } from '~/components/designSystem/Alert'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { SettingsListItem, SettingsListItemHeader } from '~/components/layouts/Settings'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const BILLING_BLOCK_ERROR_TEST_ID = 'billing-block-error'
export const BILLING_BLOCK_RETRY_BUTTON_TEST_ID = 'billing-block-retry-button'
export const BILLING_BLOCK_LOADING_TEST_ID = 'billing-block-loading'

type BillingBlockQuery<T> = { refetch: () => void } & (
  { status: 'loading' } | { status: 'error' } | { status: 'success'; data: T }
)

type BillingBlockProps<T> = {
  title: string
  description?: string
  action?: JSX.Element
  // Between the header and the content, kept through every state (a search input keeps its value).
  toolbar?: ReactNode
  query: BillingBlockQuery<T>
  isEmpty: (data: T) => boolean
  emptyState: ReactNode
  loadingState?: ReactNode
  children: (data: T) => ReactNode
  'data-test'?: string
}

// One frame per block: each block loads, fails and retries on its own, so one failing
// billing-accounts endpoint never blanks the page.
export const BillingBlock = <T,>({
  title,
  description,
  action,
  toolbar,
  query,
  isEmpty,
  emptyState,
  loadingState,
  children,
  'data-test': dataTest,
}: BillingBlockProps<T>): JSX.Element => {
  const { translate } = useInternationalization()

  const renderContent = (): ReactNode => {
    if (query.status === 'loading') {
      return (
        loadingState ?? (
          <div className="flex flex-col gap-3" data-test={BILLING_BLOCK_LOADING_TEST_ID}>
            <Skeleton variant="text" className="w-60" />
            <Skeleton variant="text" className="w-40" />
          </div>
        )
      )
    }

    if (query.status === 'error') {
      return (
        <Alert
          type="danger"
          data-test={BILLING_BLOCK_ERROR_TEST_ID}
          ButtonProps={{
            label: translate('text_63e27c56dfe64b846474efa3'),
            onClick: query.refetch,
            'data-test': BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
          }}
        >
          {translate('text_1796402696638i0jnwoxrmev')}
        </Alert>
      )
    }

    if (isEmpty(query.data)) return emptyState

    return children(query.data)
  }

  return (
    <SettingsListItem data-test={dataTest}>
      <SettingsListItemHeader label={title} sublabel={description} action={action} />

      {toolbar}

      {renderContent()}
    </SettingsListItem>
  )
}
