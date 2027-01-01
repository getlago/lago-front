import { ComponentProps } from 'react'

import { Typography } from '~/components/designSystem/Typography'
import { DEFAULT_MAPPING_KEY } from '~/pages/settings/integrations/common'

import { StripeIntegrationMapItemFormWrapper } from './StripeIntegrationMapItemFormWrapper'
import { useStripeIntegrationItems } from './useStripeIntegrationItems'

type StripeIntegrationMapItemDrawerContentProps = {
  title: string
  description: string
  form: ComponentProps<typeof StripeIntegrationMapItemFormWrapper>['form']
  integrationId: string | undefined
}

// A Stripe mapping holds for the whole organization: the drawer shows one field, without the
// default and per billing entity sections of the other integrations.
export const StripeIntegrationMapItemDrawerContent = ({
  title,
  description,
  form,
  integrationId,
}: StripeIntegrationMapItemDrawerContentProps): JSX.Element => {
  const { items, isLoading, reloadOutcome, refresh } = useStripeIntegrationItems(integrationId)

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-1">
        <Typography variant="headline">{title}</Typography>
        <Typography>{description}</Typography>
      </div>
      <StripeIntegrationMapItemFormWrapper
        form={form}
        billingEntityKey={DEFAULT_MAPPING_KEY}
        items={items}
        isLoading={isLoading}
        reloadOutcome={reloadOutcome}
        integrationId={integrationId}
        onRefresh={refresh}
      />
    </div>
  )
}
