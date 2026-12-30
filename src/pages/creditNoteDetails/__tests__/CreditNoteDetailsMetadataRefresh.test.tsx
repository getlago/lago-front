import { act, screen } from '@testing-library/react'
import { ReactElement, useState } from 'react'
import { useParams } from 'react-router'

import { CurrencyEnum, GetCreditNoteForDetailsQuery } from '~/generated/graphql'
import { render } from '~/test-utils'

import CreditNoteDetails from '../CreditNoteDetails'

type CreditNote = NonNullable<GetCreditNoteForDetailsQuery['creditNote']>

const createCreditNote = (metadata: CreditNote['metadata']): CreditNote => ({
  id: 'credit-note-123',
  number: 'CN-001',
  canBeVoided: true,
  totalAmountCents: '10000',
  creditAmountCents: '10000',
  refundAmountCents: '0',
  offsetAmountCents: '0',
  currency: CurrencyEnum.Usd,
  integrationSyncable: false,
  taxProviderSyncable: false,
  metadata,
  billingEntity: { id: 'billing-entity-1', name: 'Billing Entity', einvoicing: false },
  customer: { id: 'customer-123', integrationCustomers: [] },
})

let mockCreditNote: CreditNote

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetCreditNoteForDetailsQuery: () => ({
    data: { creditNote: mockCreditNote },
    loading: false,
    error: undefined,
  }),
}))

jest.mock('~/components/creditNote/CreditNoteDetailsOverview', () => ({
  CreditNoteDetailsOverview: () => null,
}))

const mockOpenedWith = jest.fn()

jest.mock('../metadataEditDrawer/useMetadataEditDrawer', () => ({
  useMetadataEditDrawer: ({ creditNote }: { creditNote: CreditNote }) => ({
    openDrawer: () => mockOpenedWith(creditNote.metadata),
  }),
}))

let refresh: () => void

// A stable host: rerendering from another root would remount the page and hide the bug.
const Host = (): ReactElement => {
  const [, setVersion] = useState(0)

  refresh = () => setVersion((version) => version + 1)

  return <CreditNoteDetails />
}

describe('CreditNoteDetails metadata refresh', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useParams).mockReturnValue({
      customerId: 'customer-123',
      invoiceId: 'invoice-123',
      creditNoteId: 'credit-note-123',
    })
    mockCreditNote = createCreditNote([])
  })

  describe('GIVEN the page is displayed without metadata', () => {
    describe('WHEN a save brings new metadata into the query data', () => {
      it('THEN should show it on the page and seed the reopened drawer with it', () => {
        render(<Host />)

        expect(screen.queryByText('saved_key')).not.toBeInTheDocument()

        const metadata = [{ key: 'saved_key', value: 'saved_value' }]

        mockCreditNote = createCreditNote(metadata)
        act(() => refresh())

        expect(screen.getByText('saved_key')).toBeInTheDocument()
        expect(screen.getByText('saved_value')).toBeInTheDocument()

        act(() => screen.getByRole('button').click())

        expect(mockOpenedWith).toHaveBeenCalledWith(metadata)
      })
    })
  })
})
