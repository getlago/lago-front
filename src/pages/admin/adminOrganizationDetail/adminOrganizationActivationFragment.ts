import { gql } from '@apollo/client'

gql`
  fragment AdminOrganizationActivation on AdminOrganization {
    id
    activationStatus
    deactivationReason
    deactivationNote
    deactivatedAt
    deactivatedByEmail
  }
`
