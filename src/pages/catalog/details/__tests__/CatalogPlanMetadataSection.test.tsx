import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import {
  ItemMetadataFormValues,
  UseItemMetadataDrawerProps,
} from '~/components/metadata/useItemMetadataDrawer'
import { addToast } from '~/core/apolloClient'
import {
  GetCatalogPlanMetadataForEditionDocument,
  UpdateCatalogPlanMetadataDocument,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import {
  CATALOG_PLAN_METADATA_ACTION_TEST_ID,
  CatalogPlanMetadataSection,
} from '../CatalogPlanMetadataSection'

type Pair = { key: string; value?: string | null }

const mockHasPermissions = jest.fn()
const mockOpenDrawer = jest.fn()
let mockDrawerProps: UseItemMetadataDrawerProps

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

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

const buildPairs = (count: number): Array<{ key: string; value: string }> =>
  Array.from({ length: count }, (_, index) => ({
    key: `key_${String(index + 1).padStart(2, '0')}`,
    value: `value_${index + 1}`,
  }))

const buildReadMock = (
  metadata: Pair[] | null,
  { plan = true }: { plan?: boolean } = {},
): TestMocksType[number] => ({
  request: { query: GetCatalogPlanMetadataForEditionDocument, variables: { id: 'plan-1' } },
  result: {
    data: {
      catalogPlan: plan
        ? {
            __typename: 'CatalogPlan',
            id: 'plan-1',
            metadata: metadata?.map((pair) => ({ __typename: 'ItemMetadata', ...pair })) ?? null,
          }
        : null,
    },
  },
})

const buildMutationMock = (
  metadata: Array<{ key: string; value: string }>,
  overrides: Partial<NonNullable<TestMocksType[number]['result']>> = {},
): TestMocksType[number] => ({
  request: {
    query: UpdateCatalogPlanMetadataDocument,
    variables: { input: { id: 'plan-1', metadata } },
  },
  result: {
    data: {
      updateCatalogPlan: {
        __typename: 'CatalogPlan',
        id: 'plan-1',
        metadata: metadata.map((pair) => ({ __typename: 'ItemMetadata', ...pair })),
      },
    },
    ...overrides,
  },
})

type RenderProps = {
  metadata?: Pair[]
  hasError?: boolean
  mocks?: TestMocksType
}

const renderSection = ({ metadata, hasError = false, mocks = [] }: RenderProps) =>
  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <CatalogPlanMetadataSection catalogPlanId="plan-1" metadata={metadata} hasError={hasError} />
    </AllTheProviders>,
  )

describe('CatalogPlanMetadataSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
  })

  afterEach(() => {
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN the plan is not readable yet', () => {
    it('WHEN the plan is not loaded yet THEN shows no action and no empty state', () => {
      renderSection({ metadata: undefined })

      expect(screen.queryByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the query failed THEN shows the error state, no action and no endless skeleton', () => {
      const { container } = renderSection({ metadata: undefined, hasError: true })

      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
      expect(screen.queryByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN no metadata', () => {
    it('THEN renders the empty state', async () => {
      renderSection({ metadata: [] })

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
    })

    it('THEN shows the Add metadata action', async () => {
      renderSection({ metadata: [] })

      expect(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).toHaveTextContent(
        'Add metadata',
      )
    })
  })

  describe('GIVEN some metadata', () => {
    it('THEN renders one row per pair and a dash for a null value', async () => {
      renderSection({
        metadata: [
          { key: 'region', value: 'eu' },
          { key: 'tier', value: null },
        ],
      })

      expect(await screen.findByText('region')).toBeInTheDocument()
      expect(screen.getByText('eu')).toBeInTheDocument()
      expect(screen.getByText('tier')).toBeInTheDocument()
      expect(screen.getByText('-')).toBeInTheDocument()
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
    })

    it('THEN shows the Edit metadata action', async () => {
      renderSection({ metadata: [{ key: 'region', value: 'eu' }] })

      expect(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).toHaveTextContent(
        'Edit metadata',
      )
    })

    it('WHEN the user lacks plansUpdate THEN hides the action', () => {
      mockHasPermissions.mockReturnValue(false)

      renderSection({ metadata: [{ key: 'region', value: 'eu' }] })

      expect(screen.queryByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).not.toBeInTheDocument()
      expect(mockHasPermissions).toHaveBeenCalledWith(['plansUpdate'])
    })
  })

  describe('GIVEN the action is clicked', () => {
    it('THEN seeds the drawer from a fresh network read, not from the loaded props', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'stale', value: 'old' }],
        mocks: [
          buildReadMock([
            { key: 'region', value: 'eu' },
            { key: 'from_integration', value: 'patched' },
          ]),
        ],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(mockOpenDrawer).toHaveBeenCalledWith({
          metadata: [
            { key: 'region', value: 'eu' },
            { key: 'from_integration', value: 'patched' },
          ],
        }),
      )
    })

    it('WHEN a stored value is null THEN opens Edit with an empty string', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'tier', value: null }],
        mocks: [buildReadMock([{ key: 'tier', value: null }])],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(mockOpenDrawer).toHaveBeenCalledWith({ metadata: [{ key: 'tier', value: '' }] }),
      )
    })

    it('WHEN the plan now has no pairs THEN opens the drawer empty (create flow)', async () => {
      const user = userEvent.setup()

      renderSection({ metadata: [], mocks: [buildReadMock(null)] })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() => expect(mockOpenDrawer).toHaveBeenCalledWith({ metadata: [] }))
    })

    it('WHEN the read returns no plan THEN refuses to open and raises a danger toast', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [buildReadMock(null, { plan: false })],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('WHEN the read fails THEN refuses to open and raises a danger toast', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [
          {
            request: {
              query: GetCatalogPlanMetadataForEditionDocument,
              variables: { id: 'plan-1' },
            },
            error: new Error('network down'),
          },
        ],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN repeated opens', () => {
    const readRequest = {
      query: GetCatalogPlanMetadataForEditionDocument,
      variables: { id: 'plan-1' },
    }

    it('WHEN the second read fails after a first success THEN refuses to open and raises a danger toast', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [
          buildReadMock([{ key: 'region', value: 'eu' }]),
          { request: readRequest, error: new Error('network down') },
        ],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      await waitFor(() => expect(mockOpenDrawer).toHaveBeenCalledTimes(1))
      mockOpenDrawer.mockClear()

      await user.click(screen.getByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('THEN reads from the network each time, seeding the last open from the latest read', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [
          buildReadMock([{ key: 'region', value: 'eu' }]),
          buildReadMock([{ key: 'region', value: 'us' }]),
        ],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      await waitFor(() => expect(mockOpenDrawer).toHaveBeenCalledTimes(1))

      await user.click(screen.getByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      await waitFor(() => expect(mockOpenDrawer).toHaveBeenCalledTimes(2))

      expect(mockOpenDrawer).toHaveBeenLastCalledWith({
        metadata: [{ key: 'region', value: 'us' }],
      })
    })

    it('WHEN the action is double clicked during the read THEN opens the drawer once', async () => {
      const user = userEvent.setup()

      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [buildReadMock([{ key: 'region', value: 'eu' }])],
      })

      await user.dblClick(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() => expect(mockOpenDrawer).toHaveBeenCalledTimes(1))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(mockOpenDrawer).toHaveBeenCalledTimes(1)
    })

    it('WHEN another plan is shown before the read returns THEN does not open the drawer', async () => {
      const user = userEvent.setup()
      const mocks = [{ ...buildReadMock([{ key: 'region', value: 'eu' }]), delay: 30 }]
      const { rerender } = renderSection({ metadata: [{ key: 'region', value: 'eu' }], mocks })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      rerender(
        <AllTheProviders forceTypenames mocks={mocks}>
          <CatalogPlanMetadataSection catalogPlanId="plan-2" metadata={[]} />
        </AllTheProviders>,
      )
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 80))
      })

      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('WHEN another plan is shown THEN Edit opens the drawer with that plan pairs', async () => {
      const user = userEvent.setup()
      const planTwoRead: TestMocksType[number] = {
        request: { query: GetCatalogPlanMetadataForEditionDocument, variables: { id: 'plan-2' } },
        result: {
          data: {
            catalogPlan: {
              __typename: 'CatalogPlan',
              id: 'plan-2',
              metadata: [{ __typename: 'ItemMetadata', key: 'tier', value: 'gold' }],
            },
          },
        },
      }
      const { rerender } = renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [planTwoRead],
      })

      rerender(
        <AllTheProviders forceTypenames mocks={[planTwoRead]}>
          <CatalogPlanMetadataSection
            catalogPlanId="plan-2"
            metadata={[{ key: 'tier', value: 'gold' }]}
          />
        </AllTheProviders>,
      )
      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))

      await waitFor(() =>
        expect(mockOpenDrawer).toHaveBeenCalledWith({ metadata: [{ key: 'tier', value: 'gold' }] }),
      )
    })

    it('WHEN another plan is shown before a failing read returns THEN shows no toast', async () => {
      const user = userEvent.setup()
      const mocks: TestMocksType = [
        {
          request: { query: GetCatalogPlanMetadataForEditionDocument, variables: { id: 'plan-1' } },
          error: new Error('network down'),
          delay: 30,
        },
      ]
      const { rerender } = renderSection({ metadata: [{ key: 'region', value: 'eu' }], mocks })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      rerender(
        <AllTheProviders forceTypenames mocks={mocks}>
          <CatalogPlanMetadataSection catalogPlanId="plan-2" metadata={[]} />
        </AllTheProviders>,
      )
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 80))
      })

      expect(addToast).not.toHaveBeenCalled()
      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })

    it('WHEN the section unmounts before the read returns THEN does not open the drawer', async () => {
      const user = userEvent.setup()
      const { unmount } = renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [{ ...buildReadMock([{ key: 'region', value: 'eu' }]), delay: 30 }],
      })

      await user.click(await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID))
      unmount()
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 80))
      })

      expect(mockOpenDrawer).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the plan is loading', () => {
    it('THEN renders skeletons for the title and the table rows', () => {
      const { container } = renderSection({ metadata: undefined })

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
      expect(screen.queryByText('Metadata')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the drawer configuration', () => {
    it('THEN passes the description, the whole copy set and no delete-all', async () => {
      renderSection({ metadata: [] })
      await screen.findByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)

      expect(mockDrawerProps.description).toBe(
        'Store up to 50 custom key-value pairs on this plan.',
      )
      expect(mockDrawerProps.copy).toEqual({
        addTitle: 'Create metadata',
        editTitle: 'Edit metadata',
        addSubmitLabel: 'Create metadata',
        tableLabel: 'Metadata key/value',
        keyPlaceholder: 'Type a key',
        valuePlaceholder: 'Type a value',
        removeRowTooltip: 'Delete metadata',
      })
      expect(mockDrawerProps.onDelete).toBeUndefined()
    })
  })

  describe('GIVEN more than 20 pairs', () => {
    it('WHEN 21 pairs THEN shows the first 20 rows and "1-20 of 21"', async () => {
      renderSection({ metadata: buildPairs(21) })

      expect(await screen.findByText('key_20')).toBeInTheDocument()
      expect(screen.queryByText('key_21')).not.toBeInTheDocument()
      expect(screen.getByText('1-20 of 21 results')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'next page' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'previous page' })).toBeDisabled()
    })

    it('WHEN the page is 2 THEN shows rows 21 to 40 of 50', async () => {
      window.history.pushState({}, '', '/?page=2')

      renderSection({ metadata: buildPairs(50) })

      expect(await screen.findByText('key_21')).toBeInTheDocument()
      expect(screen.getByText('key_40')).toBeInTheDocument()
      expect(screen.queryByText('key_20')).not.toBeInTheDocument()
      expect(screen.getByText('21-40 of 50 results')).toBeInTheDocument()
    })

    it('WHEN exactly 20 pairs THEN there is no next page', async () => {
      renderSection({ metadata: buildPairs(20) })

      expect(await screen.findByText('key_20')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'next page' })).not.toBeInTheDocument()
      expect(screen.queryByText(/of 20 results/)).not.toBeInTheDocument()
    })

    it('WHEN the URL holds a stale page 3 with 30 pairs THEN shows rows 21-30 and corrects the URL', async () => {
      window.history.pushState({}, '', '/?page=3')

      renderSection({ metadata: buildPairs(30) })

      expect(await screen.findByText('key_21')).toBeInTheDocument()
      expect(screen.getByText('key_30')).toBeInTheDocument()
      expect(screen.queryByText('key_20')).not.toBeInTheDocument()
      await waitFor(() =>
        expect(testMockNavigateFn).toHaveBeenCalledWith({ search: 'page=2' }, { replace: true }),
      )
    })
  })

  describe('GIVEN the drawer saves', () => {
    const save = async (values: ItemMetadataFormValues): Promise<boolean | void> => {
      let result: boolean | void = undefined

      await act(async () => {
        result = await mockDrawerProps.onSave(values)
      })

      return result
    }

    it('THEN sends the pairs, toasts success and lets the drawer close', async () => {
      const pairs = [{ key: 'region', value: 'eu' }]

      renderSection({ metadata: [], mocks: [buildMutationMock(pairs)] })

      expect(await save({ metadata: pairs })).toBe(true)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: 'Plan metadata successfully edited',
      })
    })

    it('WHEN every row was removed THEN sends an empty list', async () => {
      renderSection({
        metadata: [{ key: 'region', value: 'eu' }],
        mocks: [buildMutationMock([])],
      })

      expect(await save({ metadata: [] })).toBe(true)
    })

    it('WHEN the API returns no plan THEN keeps the drawer open with an error toast', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          {
            request: {
              query: UpdateCatalogPlanMetadataDocument,
              variables: { input: { id: 'plan-1', metadata: pairs } },
            },
            result: { data: { updateCatalogPlan: null } },
          },
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message:
          'Something went wrong. Please refresh the page or contact us if the error persists.',
      })
    })

    it('WHEN the API answers not_found THEN keeps the drawer open and leaves the toast to the global handler', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          buildMutationMock(pairs, {
            data: { updateCatalogPlan: null },
            errors: [new GraphQLError('Not found', { extensions: { code: 'not_found' } })],
          }),
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).not.toHaveBeenCalled()
    })

    it('WHEN the save hits a network error THEN keeps the drawer open with one danger toast', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          {
            request: {
              query: UpdateCatalogPlanMetadataDocument,
              variables: { input: { id: 'plan-1', metadata: pairs } },
            },
            error: new Error('network down'),
          },
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    })

    it.each(['forbidden', 'organization_inactive'])(
      'WHEN the API answers %s THEN keeps the drawer open with the error toast',
      async (code) => {
        const pairs = [{ key: 'a', value: 'b' }]

        renderSection({
          metadata: [],
          mocks: [
            buildMutationMock(pairs, {
              data: { updateCatalogPlan: null },
              errors: [new GraphQLError('Refused', { extensions: { code } })],
            }),
          ],
        })

        expect(await save({ metadata: pairs })).toBe(false)
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          message:
            'Something went wrong. Please refresh the page or contact us if the error persists.',
        })
      },
    )

    it('WHEN one of several errors is not silenced THEN leaves the toast to the error link', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          buildMutationMock(pairs, {
            data: { updateCatalogPlan: null },
            errors: [
              new GraphQLError('Refused', { extensions: { code: 'forbidden' } }),
              new GraphQLError('Missing', { extensions: { code: 'not_found' } }),
            ],
          }),
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).not.toHaveBeenCalled()
    })

    it('WHEN the API answers unauthorized THEN keeps the drawer open and leaves it to the logout', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          buildMutationMock(pairs, {
            data: { updateCatalogPlan: null },
            errors: [new GraphQLError('Unauthorized', { extensions: { code: 'unauthorized' } })],
          }),
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).not.toHaveBeenCalled()
    })

    it('WHEN the API answers unprocessable_entity THEN keeps the drawer open with the error toast', async () => {
      const pairs = [{ key: 'a', value: 'b' }]

      renderSection({
        metadata: [],
        mocks: [
          buildMutationMock(pairs, {
            data: { updateCatalogPlan: null },
            errors: [
              new GraphQLError('Unprocessable', {
                extensions: { code: 'unprocessable_entity' },
              }),
            ],
          }),
        ],
      })

      expect(await save({ metadata: pairs })).toBe(false)
      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message:
          'Something went wrong. Please refresh the page or contact us if the error persists.',
      })
    })
  })
})
