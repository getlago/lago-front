import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocumentNode } from 'graphql'

import { MetadataPair } from '~/components/metadata/MetadataSection'
import {
  ItemMetadataFormValues,
  UseItemMetadataDrawerProps,
} from '~/components/metadata/useItemMetadataDrawer'
import { addToast } from '~/core/apolloClient'
import {
  GetContractWalletMetadataForEditionDocument,
  GetPlanWalletMetadataForEditionDocument,
  UpdateContractWalletMetadataDocument,
  UpdatePlanWalletMetadataDocument,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { WALLET_ID } from './fixtures'

import { WalletOwner } from '../types'
import { WALLET_METADATA_ACTION_TEST_ID, WalletMetadataSection } from '../WalletMetadataSection'

const mockOpenDrawer = jest.fn()
let mockDrawerProps: UseItemMetadataDrawerProps

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/components/metadata/useItemMetadataDrawer', () => ({
  useItemMetadataDrawer: (props: UseItemMetadataDrawerProps) => {
    mockDrawerProps = props

    return { openDrawer: mockOpenDrawer }
  },
}))

type OwnerSetup = {
  readDocument: DocumentNode
  updateDocument: DocumentNode
  queryField: 'planWallet' | 'contractWallet'
  mutationField: 'updatePlanWallet' | 'updateContractWallet'
  typename: 'PlanWallet' | 'ContractWallet'
  drawerDescription: string
}

const OWNER_SETUP: Record<WalletOwner, OwnerSetup> = {
  plan: {
    readDocument: GetPlanWalletMetadataForEditionDocument,
    updateDocument: UpdatePlanWalletMetadataDocument,
    queryField: 'planWallet',
    mutationField: 'updatePlanWallet',
    typename: 'PlanWallet',
    drawerDescription: 'Store up to 50 custom key-value pairs on this plan wallet.',
  },
  contract: {
    readDocument: GetContractWalletMetadataForEditionDocument,
    updateDocument: UpdateContractWalletMetadataDocument,
    queryField: 'contractWallet',
    mutationField: 'updateContractWallet',
    typename: 'ContractWallet',
    drawerDescription: 'Store up to 50 custom key-value pairs on this contract wallet.',
  },
}

const toApiPairs = (pairs: MetadataPair[] | null) =>
  pairs?.map((pair) => ({ __typename: 'ItemMetadata', ...pair })) ?? null

const buildReadMock = (owner: WalletOwner, metadata: MetadataPair[]): TestMocksType[number] => {
  const { readDocument, queryField, typename } = OWNER_SETUP[owner]

  return {
    request: { query: readDocument, variables: { id: WALLET_ID } },
    result: {
      data: {
        [queryField]: { __typename: typename, id: WALLET_ID, metadata: toApiPairs(metadata) },
      },
    },
  }
}

const buildUpdateMock = (
  owner: WalletOwner,
  metadata: MetadataPair[] | null,
  result: jest.Mock,
): TestMocksType[number] => {
  const { updateDocument, mutationField, typename } = OWNER_SETUP[owner]

  result.mockReturnValue({
    data: {
      [mutationField]: { __typename: typename, id: WALLET_ID, metadata: toApiPairs(metadata) },
    },
  })

  return {
    request: { query: updateDocument, variables: { input: { id: WALLET_ID, metadata } } },
    result,
  }
}

const renderSection = ({
  owner,
  metadata = [],
  canEdit = true,
  mocks = [],
}: {
  owner: WalletOwner
  metadata?: MetadataPair[]
  canEdit?: boolean
  mocks?: TestMocksType
}) =>
  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <WalletMetadataSection
        owner={owner}
        walletId={WALLET_ID}
        metadata={metadata}
        canEdit={canEdit}
      />
    </AllTheProviders>,
  )

const save = async (values: ItemMetadataFormValues): Promise<boolean | void> => {
  let result: boolean | void = undefined

  await act(async () => {
    result = await mockDrawerProps.onSave(values)
  })

  return result
}

describe('WalletMetadataSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each<WalletOwner>(['plan', 'contract'])('GIVEN a %s wallet', (owner) => {
    describe('WHEN the user can edit', () => {
      it('THEN shows the action', async () => {
        renderSection({ owner })

        expect(await screen.findByTestId(WALLET_METADATA_ACTION_TEST_ID)).toBeInTheDocument()
      })

      it('THEN passes the owner drawer description', async () => {
        renderSection({ owner })

        await waitFor(() =>
          expect(mockDrawerProps.description).toBe(OWNER_SETUP[owner].drawerDescription),
        )
      })

      it('THEN renders the drawer rows as a table', async () => {
        renderSection({ owner })

        await waitFor(() => expect(mockDrawerProps.layout).toBe('table'))
      })
    })

    describe('WHEN the user cannot edit', () => {
      it('THEN hides the action', async () => {
        renderSection({ owner, canEdit: false, metadata: [{ key: 'region', value: 'eu' }] })

        expect(await screen.findByText('region')).toBeInTheDocument()
        expect(screen.queryByTestId(WALLET_METADATA_ACTION_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the action is clicked', () => {
      it('THEN seeds the drawer from a fresh read of the wallet', async () => {
        const user = userEvent.setup()

        renderSection({
          owner,
          metadata: [{ key: 'stale', value: 'old' }],
          mocks: [buildReadMock(owner, [{ key: 'region', value: 'eu' }])],
        })

        await user.click(await screen.findByTestId(WALLET_METADATA_ACTION_TEST_ID))

        await waitFor(() =>
          expect(mockOpenDrawer).toHaveBeenCalledWith({
            metadata: [{ key: 'region', value: 'eu' }],
          }),
        )
      })
    })

    describe('WHEN the drawer saves some pairs', () => {
      it('THEN sends the whole list through the owner mutation and toasts success', async () => {
        const pairs = [
          { key: 'region', value: 'eu' },
          { key: 'tier', value: 'gold' },
        ]
        const result = jest.fn()

        renderSection({ owner, mocks: [buildUpdateMock(owner, pairs, result)] })
        await screen.findByTestId(WALLET_METADATA_ACTION_TEST_ID)

        expect(await save({ metadata: pairs })).toBe(true)
        expect(result).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith({
          severity: 'success',
          message: 'Wallet metadata successfully edited',
        })
      })
    })

    describe('WHEN the drawer saves after every row was removed', () => {
      it('THEN sends null metadata', async () => {
        const result = jest.fn()

        renderSection({
          owner,
          metadata: [{ key: 'region', value: 'eu' }],
          mocks: [buildUpdateMock(owner, null, result)],
        })
        await screen.findByTestId(WALLET_METADATA_ACTION_TEST_ID)

        expect(await save({ metadata: [] })).toBe(true)
        expect(result).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the mutation returns no wallet', () => {
      it('THEN keeps the drawer open with a danger toast', async () => {
        const pairs = [{ key: 'region', value: 'eu' }]
        const { updateDocument, mutationField } = OWNER_SETUP[owner]

        renderSection({
          owner,
          mocks: [
            {
              request: {
                query: updateDocument,
                variables: { input: { id: WALLET_ID, metadata: pairs } },
              },
              result: { data: { [mutationField]: null } },
            },
          ],
        })
        await screen.findByTestId(WALLET_METADATA_ACTION_TEST_ID)

        expect(await save({ metadata: pairs })).toBe(false)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
    })
  })
})
