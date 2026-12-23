import { ComponentProps } from 'react'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import {
  IntegrationMapItemDrawerContent,
  IntegrationMapItemDrawerContentProps,
} from '~/pages/settings/integrations/IntegrationMapItemDrawer'

import { useXeroIntegrationItems } from './useXeroIntegrationItems'
import { XeroIntegrationMapItemFormWrapper } from './XeroIntegrationMapItemFormWrapper'
import { XeroIntegrationMapItemTaxForm } from './XeroIntegrationMapItemTaxForm'

type XeroIntegrationMapItemDrawerContentProps = Omit<
  IntegrationMapItemDrawerContentProps,
  'renderForm' | 'form'
> & {
  form: ComponentProps<typeof XeroIntegrationMapItemFormWrapper>['form']
  formType: MappingTypeEnum | MappableTypeEnum | undefined
  integrationId: string | undefined
}

export const XeroIntegrationMapItemDrawerContent = ({
  formType,
  integrationId,
  form,
  ...contentProps
}: XeroIntegrationMapItemDrawerContentProps): JSX.Element => {
  const isTaxMapping = formType === MappableTypeEnum.Tax
  // The tax type is typed in, so a tax mapping has no item to load
  const { items, isLoading, refresh } = useXeroIntegrationItems(
    formType,
    isTaxMapping ? undefined : integrationId,
  )

  return (
    <IntegrationMapItemDrawerContent
      {...contentProps}
      form={form}
      renderForm={(billingEntityKey) =>
        isTaxMapping ? (
          <XeroIntegrationMapItemTaxForm form={form} billingEntityKey={billingEntityKey} />
        ) : (
          <XeroIntegrationMapItemFormWrapper
            form={form}
            billingEntityKey={billingEntityKey}
            items={items}
            isLoading={isLoading}
            formType={formType}
            integrationId={integrationId}
            onRefresh={refresh}
          />
        )
      }
    />
  )
}
