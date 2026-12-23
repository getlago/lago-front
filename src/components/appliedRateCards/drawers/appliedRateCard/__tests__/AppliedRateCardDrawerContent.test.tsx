import { MockedResponse } from '@apollo/client/testing'
import { render as rtlRender, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { COMBOBOX_LOADING_TEST_ID } from '~/components/form/ComboBox/ComboBoxInput'
import { COMBOBOX_ADD_VALUE_ITEM_TEST_ID } from '~/components/form/ComboBox/ComboBoxItemWrapper'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import {
  PAGE_TITLE_DESCRIPTION_TEST_ID,
  PAGE_TITLE_TEST_ID,
} from '~/components/layouts/CenteredPage'
import {
  AggregationTypeEnum,
  ContractAppliedRateCardBillingScopeEnum,
  CurrencyEnum,
  GetProductFiltersForAppliedRateCardDrawerDocument,
  GetProductsForAppliedRateCardDrawerDocument,
  GetRateCardsForAppliedRateCardDrawerDocument,
  ProductForAppliedRateCardDrawerFragment,
  ProductTypeEnum,
  RateCardBillingTimingEnum,
  RateCardRateBillingIntervalUnitEnum,
  RateCardRateModelEnum,
} from '~/generated/graphql'
import { useAppForm } from '~/hooks/forms/useAppform'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { RATE_PHASE_DETAILS_RATE_HISTORY_LINK_TEST_ID } from '../../../RatePhaseRateEffectiveDate'
import {
  getRatePhaseActionsTestId,
  getRatePhaseToggleTestId,
  RATE_PHASE_EDIT_ACTION_TEST_ID,
  RATE_PHASE_REVERT_ACTION_TEST_ID,
} from '../../../RatePhaseTable'
import { RATE_PHASE_FORM_DEFAULTS } from '../../ratePhase/ratePhaseFormSchema'
import {
  APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_BILLING_SCOPE_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_PRODUCT_FILTER_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_PRODUCT_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_REMOVE_FILTER_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID,
  APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID,
  AppliedRateCardDrawerContent,
  AppliedRateCardParent,
} from '../AppliedRateCardDrawerContent'
import { APPLIED_RATE_CARD_FORM_DEFAULTS } from '../validationSchema'

// jsdom has no scrollIntoView, and `scrollToAndClickElement` calls it before the click that
// reveals/focuses the product filter combobox.
Element.prototype.scrollIntoView = jest.fn()

// `react-window` virtualization never renders rows in jsdom (no real layout) - force it off,
// matching the established pattern in RateCardDrawerContent.test.tsx.
jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const { ComboBox } = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return { ComboBox: (props: ComboBoxProps) => <ComboBox {...props} virtualized={false} /> }
})

const mockOpenRateCardDrawer = jest.fn()

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

const mockOpenRatePhaseLocalDrawer = jest.fn()

jest.mock('~/components/appliedRateCards/drawers/ratePhase/useRatePhaseLocalDrawer', () => ({
  useRatePhaseLocalDrawer: () => ({ openDrawer: mockOpenRatePhaseLocalDrawer }),
}))

const PRODUCT: ProductForAppliedRateCardDrawerFragment = {
  __typename: 'Product',
  id: 'product-1',
  code: 'prod-1',
  name: 'Metered API',
  invoiceDisplayName: null,
  productType: ProductTypeEnum.Metered,
  productCategory: null,
  billableMetric: {
    __typename: 'BillableMetric',
    id: 'bm-1',
    aggregationType: AggregationTypeEnum.SumAgg,
    recurring: false,
  },
}
const CATEGORIZED_PRODUCT: ProductForAppliedRateCardDrawerFragment = {
  ...PRODUCT,
  id: 'product-2',
  code: 'prod-2',
  name: 'Storage',
  productCategory: {
    __typename: 'ProductCategory',
    id: 'category-1',
    name: 'Infrastructure',
    code: 'infra',
    invoiceDisplayName: null,
  },
}
const FIXED_PRODUCT: ProductForAppliedRateCardDrawerFragment = {
  ...PRODUCT,
  id: 'product-fixed-1',
  code: 'prod-fixed-1',
  name: 'Setup fee',
  productType: ProductTypeEnum.Fixed,
  billableMetric: null,
}
const PRODUCT_FILTER = {
  __typename: 'ProductFilter',
  id: 'filter-1',
  name: 'EU only',
  code: 'eu-only',
}

type RateCardFixture = {
  __typename: string
  id: string
  name: string
  code: string
  currency: CurrencyEnum
  billingTiming: RateCardBillingTimingEnum
  appliedPricingUnitCode: string | null
  proration: boolean
  activeRate: {
    __typename: string
    id: string
    effectiveFrom: string
    rateModel: RateCardRateModelEnum
    rateProperties: Record<string, unknown>
    billingIntervalCount: number
    billingIntervalUnit: RateCardRateBillingIntervalUnitEnum
    minAmountCents: number
    appliedPricingUnitConversionRate: number | null
  } | null
}

const RATE_CARD: RateCardFixture = {
  __typename: 'RateCard',
  id: 'rc-1',
  name: 'Standard card',
  code: 'standard-card',
  currency: CurrencyEnum.Usd,
  billingTiming: RateCardBillingTimingEnum.Arrears,
  appliedPricingUnitCode: null,
  proration: false,
  activeRate: {
    __typename: 'RateCardRate',
    id: 'rate-1',
    effectiveFrom: '2026-01-01T00:00:00Z',
    rateModel: RateCardRateModelEnum.Standard,
    rateProperties: { __typename: 'RateProperties', amount: '10' },
    billingIntervalCount: 1,
    billingIntervalUnit: RateCardRateBillingIntervalUnitEnum.Month,
    minAmountCents: 0,
    appliedPricingUnitConversionRate: null,
  },
}

const productsMock = (
  collection: ProductForAppliedRateCardDrawerFragment[] = [PRODUCT],
): MockedResponse => ({
  request: {
    query: GetProductsForAppliedRateCardDrawerDocument,
    variables: { page: 1, limit: 20 },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
  result: {
    data: { products: { collection, metadata: { currentPage: 1, totalPages: 1 } } },
  },
})

const productFiltersMock = (): MockedResponse => ({
  request: {
    query: GetProductFiltersForAppliedRateCardDrawerDocument,
    variables: { productId: PRODUCT.id },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
  result: { data: { productFilters: { collection: [PRODUCT_FILTER] } } },
})

// An instant response can land in the same render as `loading`, so the add row appears and is
// re-rendered under the click; a network-like delay keeps the search's loading state observable.
const SEARCH_RESPONSE_DELAY_MS = 100

const rateCardsMock = (
  captureVars: (vars: Record<string, unknown>) => void,
  collection: RateCardFixture[] = [RATE_CARD],
  maxUsageCount: number = Number.POSITIVE_INFINITY,
): MockedResponse => ({
  request: { query: GetRateCardsForAppliedRateCardDrawerDocument },
  variableMatcher: (vars) => {
    captureVars(vars)
    return true
  },
  maxUsageCount,
  result: { data: { rateCards: { collection } } },
})

const PLAN_PARENT: AppliedRateCardParent = { context: 'plan', planId: 'plan-1' }
const CONTRACT_PARENT: AppliedRateCardParent = { context: 'contract', contractId: 'contract-1' }

const RATE_CARD_ID_PROBE_TEST_ID = 'rate-card-id-probe'
const PRODUCT_FILTER_ID_PROBE_TEST_ID = 'product-filter-id-probe'
const RATE_PHASES_LENGTH_PROBE_TEST_ID = 'rate-phases-length-probe'
const BILLING_SCOPE_PROBE_TEST_ID = 'billing-scope-probe'
const RATE_PHASE_CODES_PROBE_TEST_ID = 'rate-phase-codes-probe'

const Host = ({ parent }: { parent: AppliedRateCardParent }): JSX.Element => {
  const form = useAppForm({ defaultValues: APPLIED_RATE_CARD_FORM_DEFAULTS })

  return (
    <>
      <button type="button" onClick={() => form.setFieldValue('productId', PRODUCT.id)}>
        select product
      </button>
      <button type="button" onClick={() => form.setFieldValue('productId', FIXED_PRODUCT.id)}>
        select fixed product
      </button>
      <form.Subscribe selector={(state) => state.values.rateCardId}>
        {(rateCardId) => <output data-test={RATE_CARD_ID_PROBE_TEST_ID}>{rateCardId}</output>}
      </form.Subscribe>
      <form.Subscribe selector={(state) => state.values.productFilterId}>
        {(productFilterId) => (
          <output data-test={PRODUCT_FILTER_ID_PROBE_TEST_ID}>{productFilterId}</output>
        )}
      </form.Subscribe>
      <form.Subscribe selector={(state) => state.values.billingScope}>
        {(billingScope) => <output data-test={BILLING_SCOPE_PROBE_TEST_ID}>{billingScope}</output>}
      </form.Subscribe>
      <form.Subscribe selector={(state) => state.values.ratePhases.length}>
        {(length) => <output data-test={RATE_PHASES_LENGTH_PROBE_TEST_ID}>{length}</output>}
      </form.Subscribe>
      <form.Subscribe
        selector={(state) => state.values.ratePhases.map((phase) => phase.code).join(',')}
      >
        {(codes) => <output data-test={RATE_PHASE_CODES_PROBE_TEST_ID}>{codes}</output>}
      </form.Subscribe>
      <AppliedRateCardDrawerContent
        form={form}
        parent={parent}
        currency={CurrencyEnum.Usd}
        openRateCardDrawer={mockOpenRateCardDrawer}
        organizationSlug="acme"
      />
    </>
  )
}

const selectRateCard = async (): Promise<void> => {
  const rateCardInput = (
    await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
  ).querySelector('input') as HTMLInputElement

  await userEvent.click(rateCardInput)
  await userEvent.click(await screen.findByText(RATE_CARD.name))
}

// The widened rate-card query spreads named fragments (`RateCardForAppliedRateCardDrawer`,
// `PropertiesForRateCardRate`); Apollo's cache needs real `__typename`s to resolve a fragment's
// type condition when reading a mocked response back out - `~/test-utils`'s own `render` always
// passes `addTypename={false}`, so this file renders directly like RateCardDrawerContent.test.tsx.
const renderContent = (
  mocks: TestMocksType = [],
  parent: AppliedRateCardParent = PLAN_PARENT,
): ReturnType<typeof rtlRender> =>
  rtlRender(<Host parent={parent} />, {
    wrapper: ({ children }) => (
      <AllTheProviders forceTypenames mocks={mocks}>
        {children}
      </AllTheProviders>
    ),
  })

describe('AppliedRateCardDrawerContent, product/filter/rate-card cascade', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  it('GIVEN the drawer body is rendered THEN the shared page title header renders', () => {
    renderContent([productsMock()])

    expect(screen.getByTestId(PAGE_TITLE_TEST_ID)).toBeInTheDocument()
    expect(screen.getByTestId(PAGE_TITLE_DESCRIPTION_TEST_ID)).toBeInTheDocument()
  })

  it('GIVEN no product selected THEN only the product combobox renders', () => {
    renderContent([productsMock()])

    expect(screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)).not.toBeInTheDocument()
    expect(
      screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID),
    ).not.toBeInTheDocument()
  })

  it('GIVEN a product is selected THEN the rate-card query runs with productIds: [productId] and no productFilterIds', async () => {
    let capturedVars: Record<string, unknown> = {}

    renderContent([productsMock(), rateCardsMock((vars) => (capturedVars = vars))])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    await waitFor(() => expect(capturedVars).toMatchObject({ productIds: [PRODUCT.id] }))
    expect(capturedVars.productFilterIds).toBeUndefined()
  })

  it('GIVEN a product is selected THEN the rate cards are queried in the drawer currency, under a label naming it', async () => {
    let capturedVars: Record<string, unknown> = {}

    renderContent([productsMock(), rateCardsMock((vars) => (capturedVars = vars))])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)

    expect(screen.getByText('Rate card in USD')).toBeInTheDocument()
    await waitFor(() =>
      expect(capturedVars).toMatchObject({ currency: CurrencyEnum.Usd, limit: 50 }),
    )
  })

  it('GIVEN a rate card search THEN it stays scoped to the drawer currency', async () => {
    let capturedVars: Record<string, unknown> = {}

    renderContent([productsMock(), rateCardsMock((vars) => (capturedVars = vars))])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)
    await userEvent.type(rateCardInput, 'premium')

    await waitFor(
      () =>
        expect(capturedVars).toMatchObject({ searchTerm: 'premium', currency: CurrencyEnum.Usd }),
      { timeout: 3000 },
    )
  })

  it('GIVEN "+ Add filter" is clicked THEN the product filter combobox reveals', async () => {
    renderContent([productsMock(), productFiltersMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID))

    expect(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_FILTER_TEST_ID)).toBeInTheDocument()
  })

  it('GIVEN a product filter is picked AND its trash is clicked THEN the filter combobox hides and productFilterId resets', async () => {
    renderContent([productsMock(), productFiltersMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID))

    const filterInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_FILTER_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(filterInput)
    await userEvent.type(filterInput, 'EU')
    await userEvent.click(await screen.findByText(PRODUCT_FILTER.name))

    await waitFor(() =>
      expect(screen.getByTestId(PRODUCT_FILTER_ID_PROBE_TEST_ID)).toHaveTextContent(
        PRODUCT_FILTER.id,
      ),
    )

    await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_REMOVE_FILTER_TEST_ID))

    expect(
      screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_FILTER_TEST_ID),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID)).toBeInTheDocument()
    expect(screen.getByTestId(PRODUCT_FILTER_ID_PROBE_TEST_ID)).toBeEmptyDOMElement()
  })

  it('GIVEN products with and without a category THEN the options are grouped under a category header and a standalone header', async () => {
    renderContent([productsMock([PRODUCT, CATEGORIZED_PRODUCT])])

    const productInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(productInput)

    expect(await screen.findByText('Infrastructure')).toBeInTheDocument()
    expect(screen.getByText('infra')).toBeInTheDocument()
    expect(screen.getByText('No product category attached')).toBeInTheDocument()

    await userEvent.click(screen.getByText(CATEGORIZED_PRODUCT.name))

    expect(productInput).toHaveValue('Storage from Infrastructure')
  })

  it('GIVEN both product and product filter are selected THEN the rate-card query includes both ids', async () => {
    let capturedVars: Record<string, unknown> = {}

    renderContent([
      productsMock(),
      productFiltersMock(),
      rateCardsMock((vars) => (capturedVars = vars)),
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_SHOW_FILTER_TEST_ID))

    const filterInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_FILTER_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(filterInput)
    await userEvent.type(filterInput, 'EU')
    await userEvent.click(await screen.findByText(PRODUCT_FILTER.name))

    await waitFor(() =>
      expect(capturedVars).toMatchObject({
        productIds: [PRODUCT.id],
        productFilterIds: [PRODUCT_FILTER.id],
      }),
    )
  })

  it('GIVEN the rate-card combobox has no matches and the user clicks "add value" THEN the stacked useRateCardDrawer opens seeded with the picked product', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined, [])])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)

    const addValueItem = await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)

    await userEvent.click(within(addValueItem).getByRole('option'))

    expect(mockOpenRateCardDrawer).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: CurrencyEnum.Usd,
        attachToProduct: expect.objectContaining({ id: PRODUCT.id }),
        onCreated: expect.any(Function),
      }),
    )
  })

  it('GIVEN rate cards are listed THEN the "Create rate card" row is absent', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)

    expect(await screen.findByText(RATE_CARD.name)).toBeInTheDocument()
    expect(screen.queryByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN a rate card search matches nothing THEN "Create rate card" shows once the search resolves, as the only option', async () => {
    let lastVars: Record<string, unknown> = {}

    renderContent([
      productsMock(),
      {
        ...rateCardsMock(() => undefined),
        variableMatcher: (vars) => !vars?.searchTerm,
      },
      {
        ...rateCardsMock(() => undefined, []),
        variableMatcher: (vars) => {
          lastVars = vars ?? {}
          return !!vars?.searchTerm
        },
        delay: 2000,
      },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardField = await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    const rateCardInput = rateCardField.querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)
    await userEvent.type(rateCardInput, 'unknown-card')
    await waitFor(() => expect(lastVars.searchTerm).toBe('unknown-card'), { timeout: 3000 })

    expect(within(rateCardField).getByTestId(COMBOBOX_LOADING_TEST_ID)).toBeInTheDocument()
    expect(screen.queryByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)).not.toBeInTheDocument()

    const addValueOption = within(
      await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID, undefined, { timeout: 4000 }),
    ).getByRole('option')

    expect(screen.getAllByRole('option')).toEqual([addValueOption])
  })

  it('GIVEN the rate cards query fails THEN "Create rate card" stays hidden', async () => {
    renderContent([
      productsMock(),
      {
        request: { query: GetRateCardsForAppliedRateCardDrawerDocument },
        variableMatcher: () => true,
        maxUsageCount: Number.POSITIVE_INFINITY,
        error: new Error('Network error'),
      },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardField = await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)

    await userEvent.click(rateCardField.querySelector('input') as HTMLInputElement)
    await waitFor(() =>
      expect(within(rateCardField).queryByTestId(COMBOBOX_LOADING_TEST_ID)).not.toBeInTheDocument(),
    )

    expect(screen.queryByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN the stacked drawer calls onCreated THEN this drawer sets its rateCardId field to the new code, and the stacked drawer is already closed', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined, [])])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)

    const addValueItem = await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)

    await userEvent.click(within(addValueItem).getByRole('option'))

    const onCreated = mockOpenRateCardDrawer.mock.calls.at(-1)?.[0]?.onCreated

    onCreated({ id: 'new-rc-id', name: 'New card', code: 'new-code' })

    await waitFor(() =>
      expect(screen.getByTestId(RATE_CARD_ID_PROBE_TEST_ID)).toHaveTextContent('new-code'),
    )
  })
})

describe('AppliedRateCardDrawerContent, rate phases section', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  it('GIVEN a product but no rate card selected THEN the rate phases section does not render', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined, [])])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    expect(
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID),
    ).toBeInTheDocument()
    expect(screen.queryByText('Rate phases')).not.toBeInTheDocument()
    expect(screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN a rate card with no phase and no active rate THEN the add action renders', async () => {
    renderContent([
      productsMock(),
      rateCardsMock(() => undefined, [{ ...RATE_CARD, activeRate: null }]),
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    expect(await screen.findByText('Rate phases')).toBeInTheDocument()
    expect(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID)).toBeInTheDocument()
  })

  it('GIVEN a rate card selected AND "Add a phase" clicked THEN the local rate-phase drawer opens with the current phases as positions', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    expect(mockOpenRatePhaseLocalDrawer).toHaveBeenCalledWith(
      expect.objectContaining({
        otherPhases: [{ code: 'default', name: '' }],
        onSave: expect.any(Function),
      }),
    )
  })

  it("GIVEN the local drawer calls onSave THEN the phase is appended to the form's ratePhases array", async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave(
      {
        code: 'phase-1',
        name: 'Phase 1',
        durationType: 'finite',
        durationCycleCount: '1',
        positionMode: 'before',
        positionReferenceCode: 'default',
      },
      {},
    )

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('2'),
    )
    expect(screen.getByText('Phase 1')).toBeInTheDocument()
  })

  it('GIVEN an overridden phase WHEN reverted from its actions THEN it runs on the active rate again', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave(
      {
        ...RATE_PHASE_FORM_DEFAULTS,
        code: 'intro',
        name: 'Intro',
        durationType: 'finite',
        durationCycleCount: '1',
        positionMode: 'before',
        positionReferenceCode: 'default',
        overrideEnabled: true,
        billingIntervalCount: '14',
        billingIntervalUnit: RateCardRateBillingIntervalUnitEnum.Day,
      },
      {},
    )

    expect(await screen.findByText('Overridden')).toBeInTheDocument()

    await userEvent.click(screen.getByTestId(getRatePhaseActionsTestId(0)))
    await userEvent.click(screen.getByTestId(RATE_PHASE_REVERT_ACTION_TEST_ID))

    // Both the reverted phase and the seeded default phase now run on the active rate.
    await waitFor(() => expect(screen.getAllByText('Default rate')).toHaveLength(2))
    expect(screen.queryByText('Overridden')).not.toBeInTheDocument()
  })

  it('GIVEN a phase on the active rate THEN "See rate history" links to the rate card in the current organization', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave({ ...RATE_PHASE_FORM_DEFAULTS, code: 'main', name: 'Main' }, {})

    await userEvent.click(await screen.findByTestId(getRatePhaseToggleTestId(0)))

    const link = screen
      .getAllByTestId(RATE_PHASE_DETAILS_RATE_HISTORY_LINK_TEST_ID)
      .find((element) => element.tagName === 'A')

    expect(link).toHaveAttribute('href', '/acme/product-catalog/rate-cards/rc-1/rates')
  })

  it('GIVEN a phase saved before an existing one THEN it is inserted at that position', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))
    mockOpenRatePhaseLocalDrawer.mock.calls
      .at(-1)?.[0]
      ?.onSave({ code: 'standard', name: 'Standard', durationType: 'forever' }, {})

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASE_CODES_PROBE_TEST_ID)).toHaveTextContent('standard'),
    )

    await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const { otherPhases, onSave } = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0] ?? {}

    expect(otherPhases).toEqual([
      { code: 'default', name: '' },
      { code: 'standard', name: 'Standard' },
    ])

    onSave(
      {
        code: 'trial',
        name: 'Trial',
        positionMode: 'before',
        positionReferenceCode: 'standard',
        durationType: 'finite',
        durationCycleCount: '1',
      },
      {},
    )

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASE_CODES_PROBE_TEST_ID)).toHaveTextContent(
        'trial,standard',
      ),
    )
  })

  it('GIVEN a forever phase is not the last one THEN the only-last-forever warning renders', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))
    mockOpenRatePhaseLocalDrawer.mock.calls
      .at(-1)?.[0]
      ?.onSave({ code: 'standard', name: 'Standard', durationType: 'forever' }, {})
    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('1'),
    )

    await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))
    mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave(
      {
        code: 'extra',
        name: 'Extra',
        positionMode: 'after',
        positionReferenceCode: 'standard',
        durationType: 'forever',
      },
      {},
    )

    expect(
      await screen.findByText(
        'Only the last phase can run forever. Set a duration on the other phases to continue.',
      ),
    ).toBeInTheDocument()
  })

  it('GIVEN the product changes through the combobox THEN the rate card and phases reset', async () => {
    renderContent([productsMock([PRODUCT, CATEGORIZED_PRODUCT]), rateCardsMock(() => undefined)])

    const productInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(productInput)
    await userEvent.click(await screen.findByText(PRODUCT.name))
    await selectRateCard()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))
    mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave(
      {
        code: 'standard',
        name: 'Standard',
        durationType: 'finite',
        durationCycleCount: '1',
        positionMode: 'before',
        positionReferenceCode: 'default',
      },
      {},
    )
    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('2'),
    )

    await userEvent.click(productInput)
    await userEvent.click(await screen.findByText(CATEGORIZED_PRODUCT.name))

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('0'),
    )
    expect(screen.getByTestId(RATE_CARD_ID_PROBE_TEST_ID)).toBeEmptyDOMElement()
  })

  it("GIVEN the local array's last phase is finite THEN the warning alert renders", async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    // Edits the seeded default phase instead of adding one: appending leaves its own
    // `forever` duration before the new phase, tripping the sequencing alert instead.
    await userEvent.click(await screen.findByTestId(getRatePhaseActionsTestId(0)))
    await userEvent.click(screen.getByTestId(RATE_PHASE_EDIT_ACTION_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave(
      { code: 'phase-1', durationType: 'finite', durationCycleCount: '3' },
      { replaceIndex: 0 },
    )

    expect(
      await screen.findByText(
        'Only the last phase can run forever. Make sure all previous phases have a defined duration before continuing.',
      ),
    ).toBeInTheDocument()
  })

  it('GIVEN only the seeded default phase, or a finite phase placed before it THEN the warning alert does not render', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()

    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave(
      {
        code: 'phase-1',
        durationType: 'finite',
        durationCycleCount: '3',
        positionMode: 'before',
        positionReferenceCode: 'default',
      },
      {},
    )

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('2'),
    )
    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()
  })

  it('GIVEN phases were added WHEN a rate card search misses the selected card THEN the selection and the phases stay', async () => {
    const otherRateCard: RateCardFixture = {
      ...RATE_CARD,
      id: 'rc-other',
      name: 'Other card',
      code: 'other-card',
    }

    renderContent([
      productsMock(),
      {
        ...rateCardsMock(() => undefined),
        result: (vars: Record<string, unknown>) => ({
          data: { rateCards: { collection: vars.searchTerm ? [otherRateCard] : [RATE_CARD] } },
        }),
      },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()
    await userEvent.click(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID))

    const onSave = mockOpenRatePhaseLocalDrawer.mock.calls.at(-1)?.[0]?.onSave

    onSave(
      {
        ...RATE_PHASE_FORM_DEFAULTS,
        code: 'phase-1',
        name: 'Phase 1',
        durationType: 'finite',
        durationCycleCount: '1',
        positionMode: 'before',
        positionReferenceCode: 'default',
      },
      {},
    )

    await waitFor(() =>
      expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('2'),
    )

    const rateCardInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)
    await userEvent.type(rateCardInput, 'other')

    expect(await screen.findByText(otherRateCard.name, undefined, { timeout: 3000 })).toBeVisible()
    await userEvent.tab()

    expect(screen.getByTestId(RATE_CARD_ID_PROBE_TEST_ID)).toHaveTextContent(RATE_CARD.code)
    expect(screen.getByTestId(RATE_PHASES_LENGTH_PROBE_TEST_ID)).toHaveTextContent('2')
  })

  it('GIVEN a product picked WHEN a product search misses it THEN the product and the rate card stay', async () => {
    renderContent([
      {
        ...productsMock(),
        request: { query: GetProductsForAppliedRateCardDrawerDocument },
        variableMatcher: () => true,
        result: (vars: Record<string, unknown>) => ({
          data: {
            products: {
              collection: vars.searchTerm ? [CATEGORIZED_PRODUCT] : [PRODUCT],
              metadata: { currentPage: 1, totalPages: 1 },
            },
          },
        }),
      },
      rateCardsMock(() => undefined),
    ])

    const productInput = screen
      .getByTestId(APPLIED_RATE_CARD_DRAWER_PRODUCT_TEST_ID)
      .querySelector('input') as HTMLInputElement

    await userEvent.click(productInput)
    await userEvent.click(await screen.findByText(PRODUCT.name))
    await selectRateCard()

    await userEvent.click(productInput)
    await userEvent.type(productInput, 'storage')

    expect(
      await screen.findByText(CATEGORIZED_PRODUCT.name, undefined, { timeout: 3000 }),
    ).toBeVisible()
    await userEvent.tab()

    expect(screen.getByTestId(RATE_CARD_ID_PROBE_TEST_ID)).toHaveTextContent(RATE_CARD.code)
  })

  it('GIVEN "Create rate card" is clicked on an unknown search THEN the typed text is never selected', async () => {
    let lastVars: Record<string, unknown> = {}

    renderContent([
      productsMock(),
      { ...rateCardsMock((vars) => (lastVars = vars), []), delay: SEARCH_RESPONSE_DELAY_MS },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)
    await userEvent.type(rateCardInput, 'unknown-card')
    await waitFor(() => expect(lastVars.searchTerm).toBe('unknown-card'), { timeout: 3000 })

    const addValueItem = await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID, undefined, {
      timeout: 3000,
    })

    await userEvent.click(within(addValueItem).getByRole('option'))

    expect(mockOpenRateCardDrawer).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId(RATE_CARD_ID_PROBE_TEST_ID)).toBeEmptyDOMElement()
  })

  it('GIVEN a rate card is created via the stacked escape hatch THEN the rate phase section still appears once the newly created rate card resolves', async () => {
    const newRateCard: RateCardFixture = {
      ...RATE_CARD,
      id: 'new-rc-id',
      code: 'new-code',
      name: 'New card',
    }

    renderContent([
      productsMock(),
      rateCardsMock(() => undefined, [], 1),
      rateCardsMock(() => undefined, [newRateCard]),
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)

    const addValueItem = await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)

    await userEvent.click(within(addValueItem).getByRole('option'))

    const onCreated = mockOpenRateCardDrawer.mock.calls.at(-1)?.[0]?.onCreated

    onCreated({ id: newRateCard.id, name: newRateCard.name, code: newRateCard.code })

    await waitFor(() =>
      expect(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID)).toBeInTheDocument(),
    )
  })

  it('GIVEN a search that the created rate card does not match THEN it still resolves and gets selected', async () => {
    const newRateCard: RateCardFixture = {
      ...RATE_CARD,
      id: 'new-rc-id',
      code: 'new-code',
      name: 'New card',
    }
    let lastVars: Record<string, unknown> = {}

    renderContent([
      productsMock(),
      {
        ...rateCardsMock((vars) => (lastVars = vars)),
        delay: SEARCH_RESPONSE_DELAY_MS,
        result: (vars: Record<string, unknown>) => {
          if (vars.code === newRateCard.code) {
            return { data: { rateCards: { collection: [newRateCard] } } }
          }

          return { data: { rateCards: { collection: vars.searchTerm ? [] : [RATE_CARD] } } }
        },
      },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    const rateCardInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.click(rateCardInput)
    await userEvent.type(rateCardInput, 'premium')
    await waitFor(() => expect(lastVars.searchTerm).toBe('premium'), { timeout: 3000 })

    await userEvent.click(
      within(await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)).getByRole('option'),
    )

    mockOpenRateCardDrawer.mock.calls
      .at(-1)?.[0]
      ?.onCreated({ id: newRateCard.id, name: newRateCard.name, code: newRateCard.code })

    await waitFor(() =>
      expect(screen.getByTestId(APPLIED_RATE_CARD_DRAWER_ADD_PHASE_TEST_ID)).toBeInTheDocument(),
    )
    expect(lastVars).toMatchObject({ code: newRateCard.code, productIds: [PRODUCT.id] })
    expect(lastVars.searchTerm).toBeUndefined()
  })
})

describe('AppliedRateCardDrawerContent, contract lifecycle dates', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  it('GIVEN a product is picked THEN neither a billing anchor date nor an effective date field renders', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)

    expect(screen.queryByText('Billing anchor date')).not.toBeInTheDocument()
    expect(screen.queryByText(/effective date/i)).not.toBeInTheDocument()
  })
})

describe('AppliedRateCardDrawerContent, billing scope', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  it('GIVEN a product is selected AND no rate card yet THEN the billing scope does not render', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))

    expect(
      screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_BILLING_SCOPE_TEST_ID),
    ).not.toBeInTheDocument()
  })

  it('GIVEN a rate card is selected THEN the billing scope renders both options', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    const billingScope = await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_BILLING_SCOPE_TEST_ID)

    expect(within(billingScope).getByText(/^Cycle/)).toBeInTheDocument()
    expect(within(billingScope).getByText(/^Segment/)).toBeInTheDocument()
  })

  it('GIVEN Segment is picked WHEN the product changes THEN the billing scope resets to Cycle', async () => {
    renderContent([productsMock([PRODUCT, FIXED_PRODUCT]), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    const billingScope = await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_BILLING_SCOPE_TEST_ID)

    await userEvent.click(within(billingScope).getByText(/^Segment/))
    expect(screen.getByTestId(BILLING_SCOPE_PROBE_TEST_ID)).toHaveTextContent(
      ContractAppliedRateCardBillingScopeEnum.Segment,
    )

    await userEvent.click(screen.getByRole('button', { name: 'select fixed product' }))

    expect(screen.getByTestId(BILLING_SCOPE_PROBE_TEST_ID)).toHaveTextContent(
      ContractAppliedRateCardBillingScopeEnum.Cycle,
    )
  })
})

describe('AppliedRateCardDrawerContent, units for fixed products', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  it('GIVEN a metered product is selected THEN the units field does not render', async () => {
    renderContent([productsMock(), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await selectRateCard()

    expect(screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN a fixed product is selected THEN the units field renders', async () => {
    renderContent([productsMock([PRODUCT, FIXED_PRODUCT]), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select fixed product' }))
    await selectRateCard()

    expect(await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID)).toBeInTheDocument()
  })

  it('GIVEN units is typed on a fixed product WHEN the product changes THEN units resets and stays empty if it is re-selected', async () => {
    renderContent([productsMock([PRODUCT, FIXED_PRODUCT]), rateCardsMock(() => undefined)])

    await userEvent.click(screen.getByRole('button', { name: 'select fixed product' }))
    await selectRateCard()

    const unitsInput = (
      await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID)
    ).querySelector('input') as HTMLInputElement

    await userEvent.type(unitsInput, '5')
    expect(unitsInput).toHaveValue('5')

    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    expect(screen.queryByTestId(APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'select fixed product' }))
    await selectRateCard()

    expect(
      (await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_UNITS_TEST_ID)).querySelector('input'),
    ).toHaveValue('')
  })
})

describe('AppliedRateCardDrawerContent, already priced rate cards', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(() => true)
  })

  const openRateCards = async (): Promise<void> => {
    await userEvent.click(screen.getByRole('button', { name: 'select product' }))
    await userEvent.click(
      (await screen.findByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)).querySelector(
        'input',
      ) as HTMLInputElement,
    )
  }

  it.each([
    {
      parent: PLAN_PARENT,
      scenario: 'plan',
      excluded: { excludePricedOnPlanId: 'plan-1' },
      leftOut: 'excludePricedOnContractId',
    },
    {
      parent: CONTRACT_PARENT,
      scenario: 'contract',
      excluded: { excludePricedOnContractId: 'contract-1' },
      leftOut: 'excludePricedOnPlanId',
    },
  ])(
    'GIVEN the $scenario THEN the rate cards it already prices are excluded, and only for it',
    async ({ parent, excluded, leftOut }) => {
      const requests: Array<Record<string, unknown>> = []

      renderContent([productsMock(), rateCardsMock((vars) => requests.push(vars))], parent)

      await openRateCards()

      await waitFor(() => expect(requests.at(-1)).toMatchObject(excluded))
      requests.forEach((vars) => expect(vars).not.toHaveProperty(leftOut))
    },
  )

  it('GIVEN every rate card of the product is already priced THEN "Create rate card" shows', async () => {
    renderContent([productsMock(), rateCardsMock(() => {}, [])])

    await openRateCards()

    expect(
      await screen.findByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID, undefined, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('GIVEN the user lacks rateCardsCreate THEN "Create rate card" stays hidden', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: string[]) => !permissions.includes('rateCardsCreate'),
    )

    renderContent([productsMock(), rateCardsMock(() => {}, [])])

    await openRateCards()

    await waitFor(() => expect(mockHasPermissions).toHaveBeenCalledWith(['rateCardsCreate']))
    expect(screen.queryByTestId(COMBOBOX_ADD_VALUE_ITEM_TEST_ID)).not.toBeInTheDocument()
  })

  it('GIVEN a rate card search THEN the plan exclusion is kept', async () => {
    let capturedVars: Record<string, unknown> = {}

    renderContent([productsMock(), rateCardsMock((vars) => (capturedVars = vars))])

    await openRateCards()
    await userEvent.type(
      screen
        .getByTestId(APPLIED_RATE_CARD_DRAWER_RATE_CARD_TEST_ID)
        .querySelector('input') as HTMLInputElement,
      'premium',
    )

    await waitFor(
      () =>
        expect(capturedVars).toMatchObject({
          searchTerm: 'premium',
          excludePricedOnPlanId: 'plan-1',
        }),
      { timeout: 3000 },
    )
  })
})
