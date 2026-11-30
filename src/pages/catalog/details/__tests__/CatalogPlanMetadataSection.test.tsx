import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  ItemMetadataDrawerLabelKeys,
  ItemMetadataFormValues,
} from '~/components/metadata/ItemMetadataDrawer'
import { addToast } from '~/core/apolloClient'
import { UpdateCatalogPlanMetadataDocument } from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import {
  CATALOG_PLAN_METADATA_ACTION_TEST_ID,
  CatalogPlanMetadataSection,
} from '../CatalogPlanMetadataSection'

const mockHasPermissions = jest.fn()
const mockOpenDrawer = jest.fn()
let mockDrawerProps: {
  description: string
  labelKeys?: ItemMetadataDrawerLabelKeys
  onSave: (values: ItemMetadataFormValues) => Promise<boolean | void> | boolean | void
}

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data?: Record<string, unknown>) =>
      data ? `${key} ${data.startNumber}-${data.endNumber} of ${data.count}` : key,
  }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/components/metadata/ItemMetadataDrawer', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react')

  return {
    ItemMetadataDrawer: forwardRef((props: typeof mockDrawerProps, ref: unknown) => {
      mockDrawerProps = props
      useImperativeHandle(ref, () => ({ openDrawer: mockOpenDrawer, closeDrawer: jest.fn() }))

      return null
    }),
  }
})

const EDIT_LABEL = 'text_6405cac5c833dcf18cacff2a'
const ADD_LABEL = 'text_6405cac5c833dcf18cad0196'
const EMPTY_TITLE = 'text_1796047505677b879ezzha6x'
const EMPTY_SUBTITLE = 'text_17960475056777fkv8gir7z8'
const CREATE_TITLE = 'text_1796047505677q87kcgb807w'
const DRAWER_DESCRIPTION = 'text_1796047505677zxju1z4h0s7'
const SUCCESS_TOAST = 'text_1789030049529tdyr0nk1liw'

const buildPairs = (count: number): Array<{ key: string; value: string }> =>
  Array.from({ length: count }, (_, index) => ({
    key: `key_${String(index + 1).padStart(2, '0')}`,
    value: `value_${index + 1}`,
  }))

const buildMutationMock = (
  metadata: Array<{ key: string; value: string }>,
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
  },
})

const renderSection = (
  metadata: Array<{ key: string; value?: string | null }>,
  mocks: TestMocksType = [],
) =>
  render(
    <AllTheProviders forceTypenames mocks={mocks}>
      <CatalogPlanMetadataSection catalogPlanId="plan-1" metadata={metadata} />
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

  describe('GIVEN no metadata', () => {
    it('THEN renders the empty state under the Key and Value headers', () => {
      renderSection([])

      expect(screen.getByText('text_63fcc3218d35b9377840f5a3')).toBeInTheDocument()
      expect(screen.getByText('text_63fcc3218d35b9377840f5ab')).toBeInTheDocument()
      expect(screen.getByText(EMPTY_TITLE)).toBeInTheDocument()
      expect(screen.getByText(EMPTY_SUBTITLE)).toBeInTheDocument()
    })

    it('THEN shows the Add metadata action and opens the drawer with no pairs', async () => {
      const user = userEvent.setup()

      renderSection([])

      const action = screen.getByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)

      expect(action).toHaveTextContent(ADD_LABEL)

      await user.click(action)

      expect(mockOpenDrawer).toHaveBeenCalledWith({ metadata: [] })
    })

    it('THEN configures the drawer with the create copy', () => {
      renderSection([])

      expect(mockDrawerProps.description).toBe(DRAWER_DESCRIPTION)
      expect(mockDrawerProps.labelKeys).toEqual(
        expect.objectContaining({ addTitle: CREATE_TITLE, addSubmit: CREATE_TITLE }),
      )
    })
  })

  describe('GIVEN some metadata', () => {
    it('THEN renders one row per pair with the key and value', () => {
      renderSection([
        { key: 'region', value: 'eu' },
        { key: 'tier', value: null },
      ])

      expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument()
      expect(screen.getByText('region')).toBeInTheDocument()
      expect(screen.getByText('eu')).toBeInTheDocument()
      expect(screen.getByText('tier')).toBeInTheDocument()
      expect(screen.getByText('-')).toBeInTheDocument()
    })

    it('THEN shows the Edit metadata action and opens the drawer with the current pairs', async () => {
      const user = userEvent.setup()

      renderSection([{ key: 'region', value: 'eu' }])

      const action = screen.getByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)

      expect(action).toHaveTextContent(EDIT_LABEL)

      await user.click(action)

      expect(mockOpenDrawer).toHaveBeenCalledWith({
        metadata: [{ key: 'region', value: 'eu' }],
      })
    })

    it('WHEN the user lacks plansUpdate THEN hides the action', () => {
      mockHasPermissions.mockReturnValue(false)

      renderSection([{ key: 'region', value: 'eu' }])

      expect(screen.queryByTestId(CATALOG_PLAN_METADATA_ACTION_TEST_ID)).not.toBeInTheDocument()
      expect(mockHasPermissions).toHaveBeenCalledWith(['plansUpdate'])
    })
  })

  describe('GIVEN more than 20 pairs', () => {
    it('THEN shows the first 20 rows and the range footer', () => {
      renderSection(buildPairs(50))

      expect(screen.getByText('key_01')).toBeInTheDocument()
      expect(screen.getByText('key_20')).toBeInTheDocument()
      expect(screen.queryByText('key_21')).not.toBeInTheDocument()
      expect(screen.getByText(/1-20 of 50/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'next page' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'previous page' })).toBeDisabled()
    })

    it('WHEN the page is 2 in the URL THEN shows rows 21 to 40', () => {
      window.history.pushState({}, '', '/?page=2')

      renderSection(buildPairs(50))

      expect(screen.getByText('key_21')).toBeInTheDocument()
      expect(screen.getByText('key_40')).toBeInTheDocument()
      expect(screen.queryByText('key_20')).not.toBeInTheDocument()
      expect(screen.getByText(/21-40 of 50/)).toBeInTheDocument()
    })

    it('WHEN exactly 20 pairs THEN fits on a single page', () => {
      renderSection(buildPairs(20))

      expect(screen.getByText('key_20')).toBeInTheDocument()
    })
  })

  describe('GIVEN the drawer saves', () => {
    it('THEN sends the pairs, toasts success and lets the drawer close', async () => {
      const pairs = [{ key: 'region', value: 'eu' }]

      renderSection([], [buildMutationMock(pairs)])

      let result: boolean | void = undefined

      await act(async () => {
        result = await mockDrawerProps.onSave({ metadata: pairs })
      })

      expect(result).toBe(true)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: SUCCESS_TOAST,
      })
    })

    it('WHEN every row was removed THEN sends an empty list', async () => {
      renderSection([{ key: 'region', value: 'eu' }], [buildMutationMock([])])

      let result: boolean | void = undefined

      await act(async () => {
        result = await mockDrawerProps.onSave({ metadata: [] })
      })

      expect(result).toBe(true)
    })

    it('WHEN the API returns no plan THEN keeps the drawer open with an error toast', async () => {
      renderSection(
        [],
        [
          {
            request: {
              query: UpdateCatalogPlanMetadataDocument,
              variables: { input: { id: 'plan-1', metadata: [{ key: 'a', value: 'b' }] } },
            },
            result: { data: { updateCatalogPlan: null } },
          },
        ],
      )

      let result: boolean | void = undefined

      await act(async () => {
        result = await mockDrawerProps.onSave({ metadata: [{ key: 'a', value: 'b' }] })
      })

      expect(result).toBe(false)
      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
    })
  })

  it('renders the section title and subtitle', () => {
    renderSection([])

    const heading = screen.getByText('text_63fcc3218d35b9377840f59b')

    expect(heading).toBeInTheDocument()
    expect(
      within(heading.parentElement as HTMLElement).getByText('text_1796047505677gnljfp6qkcq'),
    ).toBeInTheDocument()
  })
})
