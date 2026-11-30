import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'
import { ComponentProps, ReactNode } from 'react'

import { addToast } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { CreateContractDocument, CreateContractStatusEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { contractForDrawerFixture } from './fixtures'

import {
  CONTRACT_DRAWER_DRAFT_CREATE_MORE_SUCCESS_KEY,
  CONTRACT_DRAWER_DRAFT_SUCCESS_KEY,
  CONTRACT_DRAWER_PUBLISH_ITEM_TEST_ID,
  CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID,
  CONTRACT_DRAWER_SUBMIT_TEST_ID,
  CONTRACT_DRAWER_TITLE_CREATE_KEY,
  CONTRACT_EXISTING_CODE_FIELD_ERRORS,
  CONTRACT_FORM_ID,
} from '../constants'
import { ContractDrawerContent } from '../ContractDrawerContent'
import { useContractDrawer } from '../useContractDrawer'

type CapturedDrawerArgs = {
  title?: string
  mainAction?: ReactNode
  secondaryAction?: ReactNode
  children?: ReactNode
  form?: { id: string; submit: () => void | Promise<void> }
  closeOnSubmitSuccess?: boolean
  shouldPromptOnClose?: () => boolean
}

let lastDrawerArgs: CapturedDrawerArgs | null = null
const mockOpen = jest.fn((args: CapturedDrawerArgs) => {
  lastDrawerArgs = args
})
const mockClose = jest.fn()
const mockNavigate = jest.fn()
let mockIsCreateMoreEnabled = false

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

jest.mock('~/components/drawers/createMore/useCreateMore', () => ({
  useCreateMore: () => ({
    createMoreControl: 'create-more-control',
    isCreateMoreEnabled: () => mockIsCreateMoreEnabled,
    resetCreateMore: jest.fn(),
    resetSignal: undefined,
    notifyReset: jest.fn(),
  }),
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ organizationSlug: 'acme' }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/core/form/scrollToFirstInputError', () => ({
  scrollToFirstInputError: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

jest.mock('../ContractDrawerContent', () => ({
  ContractDrawerContent: ({ form }: ComponentProps<typeof ContractDrawerContent>) => {
    return (
      <>
        <form.AppField name="code">
          {(field) => <field.TextInputField label="Code" />}
        </form.AppField>
        <form.AppField name="name">
          {(field) => <field.TextInputField label="Name" />}
        </form.AppField>
        <button
          type="button"
          onClick={() => {
            form.setFieldValue('externalCustomerId', 'customer-external-id')
            form.setFieldValue('externalId', 'customer-contract-id')
            form.setFieldValue('code', 'initial')
            form.setFieldValue('planCode', 'enterprise')
            form.setFieldValue('name', 'Enterprise agreement')
            form.setFieldValue('billingEntityId', 'billing-entity-1')
            form.setFieldValue('consolidateInvoice', false)
            form.setFieldValue('paymentMethod', {
              paymentMethodId: 'payment-method-1',
              paymentMethodType:
                jest.requireActual('~/generated/graphql').PaymentMethodTypeEnum.Provider,
            })
            form.setFieldValue('purchaseOrderNumber', '  PO-42  ')
            form.setFieldValue('startedAt', '2099-01-01T00:00:00.000Z')
            form.setFieldValue('endedAt', '2099-02-01T00:00:00.000Z')
            form.setFieldValue('billingAnchorDate', '2099-01-01T00:00:00.000Z')
          }}
        >
          seed contract
        </button>
      </>
    )
  },
}))

const renderDrawerHook = (mocks: MockedResponse[] = []) =>
  renderHook(() => useContractDrawer(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MockedProvider
        mocks={mocks}
        addTypename={false}
        defaultOptions={{ mutate: { errorPolicy: 'all' } }}
      >
        {children}
      </MockedProvider>
    ),
  })

const renderDrawer = (): void => {
  render(
    <MockedProvider>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void lastDrawerArgs?.form?.submit()
        }}
      >
        {lastDrawerArgs?.children}
        {lastDrawerArgs?.mainAction}
      </form>
    </MockedProvider>,
  )
}

const seedContract = async (): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: 'seed contract' }))
}

const chooseMenuItem = async (itemTestId: string): Promise<void> => {
  await userEvent.click(screen.getByTestId(CONTRACT_DRAWER_SUBMIT_TEST_ID))
  await userEvent.click(await screen.findByTestId(itemTestId))
}

const publish = (): Promise<void> => chooseMenuItem(CONTRACT_DRAWER_PUBLISH_ITEM_TEST_ID)

const createdContractResult = {
  data: {
    createContract: {
      id: 'contract-1',
      name: 'Enterprise agreement',
      externalId: 'customer-contract-id',
    },
  },
}

describe('useContractDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsCreateMoreEnabled = false
    lastDrawerArgs = null
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('opens with the canonical form drawer configuration', () => {
    const { result } = renderDrawerHook()

    act(() => result.current.openDrawer())

    expect(lastDrawerArgs?.form?.id).toBe(CONTRACT_FORM_ID)
    expect(lastDrawerArgs?.closeOnSubmitSuccess).toBe(false)
    expect(lastDrawerArgs?.shouldPromptOnClose?.()).toBe(false)
  })

  it('keeps the create title and create more control', () => {
    const { result } = renderDrawerHook()

    act(() => result.current.openDrawer())

    expect(lastDrawerArgs?.title).toBe(CONTRACT_DRAWER_TITLE_CREATE_KEY)
    expect(lastDrawerArgs?.secondaryAction).toBe('create-more-control')
  })

  it('submits the selected customer and plan, then navigates to the created contract', async () => {
    let capturedInput: Record<string, unknown> = {}
    const createContractMock: MockedResponse = {
      request: { query: CreateContractDocument },
      variableMatcher: ({ input }) => {
        capturedInput = input
        return true
      },
      result: createdContractResult,
    }
    const { result } = renderDrawerHook([createContractMock])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await publish()

    await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
    expect(capturedInput).toEqual({
      externalCustomerId: 'customer-external-id',
      externalId: 'customer-contract-id',
      code: 'initial',
      planCode: 'enterprise',
      name: 'Enterprise agreement',
      billingEntityId: 'billing-entity-1',
      consolidateInvoice: false,
      invoiceCustomSection: { invoiceCustomSectionIds: [], skipInvoiceCustomSections: false },
      paymentMethod: {
        paymentMethodId: 'payment-method-1',
        paymentMethodType: 'provider',
      },
      purchaseOrderNumber: 'PO-42',
      startedAt: '2099-01-01T00:00:00.000Z',
      endedAt: '2099-02-01T00:00:00.000Z',
      billingAnchorDate: '2099-01-01',
    })
    expect(capturedInput.status).toBeUndefined()
    expect(mockNavigate).toHaveBeenCalledWith('/contracts/contract-1')
    expect(addToast).toHaveBeenCalledWith({
      severity: 'success',
      translateKey: 'text_1789552637141hilxjurcb4j',
    })
  })

  it('focuses the first invalid field when submission fails validation', async () => {
    const { result } = renderDrawerHook()

    act(() => result.current.openDrawer())
    renderDrawer()
    await publish()

    expect(scrollToFirstInputError).toHaveBeenCalledWith(
      CONTRACT_FORM_ID,
      expect.objectContaining({
        externalCustomerId: expect.anything(),
        planCode: expect.anything(),
        code: expect.anything(),
      }),
    )
  })

  it('disables the dropdown trigger once a failed submit leaves the form invalid', async () => {
    const { result } = renderDrawerHook()

    act(() => result.current.openDrawer())
    renderDrawer()
    await publish()

    await waitFor(() => {
      expect(screen.getByTestId(CONTRACT_DRAWER_SUBMIT_TEST_ID)).toBeDisabled()
    })
  })

  it('shows duplicate codes on the field and lets the user correct and resubmit', async () => {
    const { result } = renderDrawerHook([
      {
        request: { query: CreateContractDocument },
        variableMatcher: ({ input }) => input.code === 'initial',
        result: {
          data: { createContract: null },
          errors: [
            new GraphQLError('Unprocessable Entity', {
              extensions: {
                code: 'unprocessable_entity',
                details: { code: ['value_already_exist'] },
              },
            }),
          ],
        },
      },
      {
        request: { query: CreateContractDocument },
        variableMatcher: ({ input }) => input.code === 'renewal',
        result: { data: { createContract: contractForDrawerFixture } },
      },
    ])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await publish()

    expect(
      await screen.findByText(CONTRACT_EXISTING_CODE_FIELD_ERRORS.code.message),
    ).toBeInTheDocument()
    expect(scrollToFirstInputError).toHaveBeenCalledWith(
      CONTRACT_FORM_ID,
      CONTRACT_EXISTING_CODE_FIELD_ERRORS,
    )
    expect(mockClose).not.toHaveBeenCalled()
    expect(addToast).not.toHaveBeenCalled()

    const codeInput = screen.getByRole('textbox', { name: 'Code' })

    await userEvent.clear(codeInput)
    await userEvent.type(codeInput, 'renewal')
    expect(
      screen.queryByText(CONTRACT_EXISTING_CODE_FIELD_ERRORS.code.message),
    ).not.toBeInTheDocument()
    await publish()

    await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
  })

  // The form is reset for the next contract; closing it must not prompt to discard anything.
  it('leaves a pristine form after a create more save', async () => {
    mockIsCreateMoreEnabled = true
    const { result } = renderDrawerHook([
      {
        request: { query: CreateContractDocument },
        variableMatcher: () => true,
        result: { data: { createContract: contractForDrawerFixture } },
      },
    ])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await publish()

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' })),
    )
    expect(mockClose).not.toHaveBeenCalled()
    expect(lastDrawerArgs?.shouldPromptOnClose?.()).toBe(false)
    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveValue('')
  })

  it('uses the draft-specific success copy on a create-more draft save', async () => {
    mockIsCreateMoreEnabled = true
    const { result } = renderDrawerHook([
      {
        request: { query: CreateContractDocument },
        variableMatcher: () => true,
        result: { data: { createContract: contractForDrawerFixture } },
      },
    ])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await chooseMenuItem(CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID)

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: 'success',
          message: CONTRACT_DRAWER_DRAFT_CREATE_MORE_SUCCESS_KEY,
        }),
      ),
    )
    expect(addToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: 'text_1789552637141ul3xbbl8uu5' }),
    )
  })

  it('opens the publish menu on Enter instead of submitting', async () => {
    const createContractMatcher = jest.fn(() => true)
    const { result } = renderDrawerHook([
      {
        request: { query: CreateContractDocument },
        variableMatcher: createContractMatcher,
        result: createdContractResult,
      },
    ])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await userEvent.type(screen.getByRole('textbox', { name: 'Code' }), '{Enter}')

    expect(await screen.findByTestId(CONTRACT_DRAWER_PUBLISH_ITEM_TEST_ID)).toBeVisible()
    expect(screen.getByTestId(CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID)).toBeVisible()
    expect(createContractMatcher).not.toHaveBeenCalled()
    expect(mockClose).not.toHaveBeenCalled()
  })

  it('saves the contract as a draft from the menu', async () => {
    let capturedInput: Record<string, unknown> = {}
    const { result } = renderDrawerHook([
      {
        request: { query: CreateContractDocument },
        variableMatcher: ({ input }) => {
          capturedInput = input
          return true
        },
        result: createdContractResult,
      },
    ])

    act(() => result.current.openDrawer())
    renderDrawer()
    await seedContract()
    await chooseMenuItem(CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID)

    await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
    expect(capturedInput).toEqual(
      expect.objectContaining({ code: 'initial', status: CreateContractStatusEnum.Draft }),
    )
    expect(mockNavigate).toHaveBeenCalledWith('/contracts/contract-1')
    expect(addToast).toHaveBeenCalledWith({
      severity: 'success',
      translateKey: CONTRACT_DRAWER_DRAFT_SUCCESS_KEY,
    })
    expect(addToast).not.toHaveBeenCalledWith(
      expect.objectContaining({ translateKey: 'text_1789552637141hilxjurcb4j' }),
    )
  })

  // `saveAsDraft` travels as submit meta, not a form field: picking a dropdown item on
  // an untouched form must not flip `isDirty` and trigger the discard-changes prompt.
  it('leaves the form pristine when picking save as draft without editing any field', async () => {
    const { result } = renderDrawerHook()

    act(() => result.current.openDrawer())
    renderDrawer()
    await chooseMenuItem(CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID)

    expect(lastDrawerArgs?.shouldPromptOnClose?.()).toBe(false)
  })
})
