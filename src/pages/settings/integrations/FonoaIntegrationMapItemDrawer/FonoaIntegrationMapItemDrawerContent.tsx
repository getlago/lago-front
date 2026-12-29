import { ComponentProps } from 'react'

import {
  IntegrationMapItemDrawerContent,
  IntegrationMapItemDrawerContentProps,
} from '~/pages/settings/integrations/IntegrationMapItemDrawer'

import { FonoaIntegrationMapItemFormWrapper } from './FonoaIntegrationMapItemFormWrapper'
import { useFonoaIntegrationItems } from './useFonoaIntegrationItems'

type FonoaIntegrationMapItemDrawerContentProps = Omit<
  IntegrationMapItemDrawerContentProps,
  'renderForm' | 'form'
> & {
  form: ComponentProps<typeof FonoaIntegrationMapItemFormWrapper>['form']
  integrationId: string | undefined
}

export const FonoaIntegrationMapItemDrawerContent = ({
  integrationId,
  form,
  ...contentProps
}: FonoaIntegrationMapItemDrawerContentProps): JSX.Element => {
  const { items, isLoading } = useFonoaIntegrationItems(integrationId)

  return (
    <IntegrationMapItemDrawerContent
      {...contentProps}
      form={form}
      renderForm={(billingEntityKey) => (
        <FonoaIntegrationMapItemFormWrapper
          form={form}
          billingEntityKey={billingEntityKey}
          items={items}
          isLoading={isLoading}
          integrationId={integrationId}
        />
      )}
    />
  )
}
