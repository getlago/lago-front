import { gql } from '@apollo/client'

import { CustomerConnectionsSection } from '~/components/customers/connectionsSection/CustomerConnectionsSection'
import { CustomerInfoRows } from '~/components/customers/CustomerInfoRows'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { InfoRow } from '~/components/InfoRow'
import { PageSectionTitle } from '~/components/layouts/Section'
import { CustomerDetailsFragment } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

gql`
  fragment CustomerMainInfos on Customer {
    id
    customerType
    name
    firstname
    lastname
    externalId
    externalSalesforceId
    legalName
    legalNumber
    taxIdentificationNumber
    phone
    email
    currency
    addressLine1
    addressLine2
    state
    country
    city
    url
    x402AgentAddress
    zipcode
    shippingAddress {
      addressLine1
      addressLine2
      city
      country
      state
      zipcode
    }
    paymentProvider
    timezone
    paymentProviderCode
    paymentProviderCustomers {
      id
      code
      isDefault
      providerCustomerId
      providerPaymentMethods
      syncWithProvider
    }
    integrationCustomers {
      ... on NetsuiteCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on AnrokCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on AvalaraCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on FonoaCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on XeroCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on QuickbooksCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
      ... on HubspotCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
        targetedObject
      }
      ... on SalesforceCustomer {
        __typename
        id
        integrationId
        externalCustomerId
        integrationType
      }
    }
    metadata {
      id
      key
      value
    }
    billingEntity {
      id
      name
      code
    }
  }
`

export const CUSTOMER_X402_SECTION_TEST_ID = 'customer-x402-section'

interface CustomerMainInfosProps {
  loading?: boolean
  customer?: CustomerDetailsFragment | null
  onEdit?: () => unknown
}

export const CustomerMainInfos = ({ loading, customer, onEdit }: CustomerMainInfosProps) => {
  const { translate } = useInternationalization()

  if (loading || !customer)
    return (
      <div className="gap-4">
        <div>
          <Skeleton variant="text" className="w-50" />
        </div>
        <div>
          <Skeleton variant="text" className="mb-3 w-20" />
          <Skeleton variant="text" className="w-50" />
        </div>
        <div>
          <Skeleton variant="text" className="mb-3 w-20" />
          <Skeleton variant="text" className="w-50" />
        </div>
      </div>
    )

  return (
    <div>
      <PageSectionTitle
        className="mb-4"
        title={translate('text_6250304370f0f700a8fdc27d')}
        subtitle={translate('text_1737059551511f5acxkfz7p4')}
        action={{
          title: translate('text_626162c62f790600f850b75a'),
          onClick: () => onEdit?.(),
        }}
      />

      <div className="flex flex-col pb-12 shadow-b" data-id="customer-info-list">
        <CustomerInfoRows customer={customer} />
      </div>

      {!!customer.x402AgentAddress && (
        <div className="flex flex-col py-12 shadow-b" data-test={CUSTOMER_X402_SECTION_TEST_ID}>
          <PageSectionTitle className="mb-4" title={translate('text_1791465078864pyzrolrd0er')} />
          <InfoRow>
            <Typography variant="caption">{translate('text_1793137178564e88z4940spd')}</Typography>
            <TypographyWithCopy color="textSecondary">
              {customer.x402AgentAddress}
            </TypographyWithCopy>
          </InfoRow>
        </div>
      )}

      <div className="mt-12">
        <CustomerConnectionsSection customer={customer} />
      </div>
    </div>
  )
}
