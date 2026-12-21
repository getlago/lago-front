import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'
import { ReactNode } from 'react'

import { CREATE_MORE_SWITCH_TEST_ID } from '~/components/drawers/createMore/CreateMoreControl'
import {
  PAGE_TITLE_DESCRIPTION_TEST_ID,
  PAGE_TITLE_TEST_ID,
} from '~/components/layouts/CenteredPage'
import { addToast } from '~/core/apolloClient'
import {
  CreateProductCategoryDocument,
  ProductCategoryForProductCategoryDrawerFragment,
  UpdateProductCategoryDocument,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  PRODUCT_DRAWER_CODE_TEST_ID,
  PRODUCT_DRAWER_REMOVE_DESCRIPTION_TEST_ID,
  PRODUCT_DRAWER_SHOW_DESCRIPTION_TEST_ID,
} from '../ProductCategoryDrawerContent'
import { useProductCategoryDrawer } from '../useProductCategoryDrawer'

type CapturedDrawerArgs = {
  title?: ReactNode
  children?: ReactNode
  mainAction?: ReactNode
  secondaryAction?: ReactNode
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

// Mock the NiceModal-backed drawer hook so Jest never loads the drawer stack
// (drawerStack.ts uses import.meta and crashes Jest) and we can capture the
// args the hook passes to `open`.
jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ organizationSlug: 'acme' }),
}))

// Vars-aware translate: keys resolve to themselves, interpolated values are
// appended so assertions can check what landed in the message.
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, vars?: Record<string, unknown>) =>
      vars ? [key, ...Object.values(vars)].join('|') : key,
  }),
}))

const productCategoryFixture: ProductCategoryForProductCategoryDrawerFragment = {
  id: 'prod-1',
  name: 'Object storage',
  code: 'object_storage',
  description: 'Base storage productCategory',
  invoiceDisplayName: 'Storage',
  attachedToPlanOrSubscription: false,
}

const createProductCategoryMockFactory = (
  overrides: Partial<MockedResponse['result']> = {},
): MockedResponse => ({
  request: { query: CreateProductCategoryDocument },
  variableMatcher: (vars) => vars?.input?.name === 'Storage' && vars?.input?.code === 'storage',
  result: {
    data: {
      createProductCategory: {
        id: 'prod-1',
        name: 'Storage',
        code: 'storage',
        description: null,
        invoiceDisplayName: null,
        attachedToPlanOrSubscription: false,
      },
    },
    ...overrides,
  },
})

const duplicateCodeError = new GraphQLError('Value already exists', {
  extensions: { code: 'value_already_exist', details: { code: ['value_already_exist'] } },
})

const otherFieldError = new GraphQLError('Value already exists', {
  extensions: { code: 'value_already_exist', details: { name: ['value_already_exist'] } },
})

const renderDrawerHook = (mocks: MockedResponse[] = []) =>
  renderHook(() => useProductCategoryDrawer(), {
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

const renderDrawerBody = () => {
  if (!lastDrawerArgs?.children) {
    throw new Error('Drawer was not opened')
  }
  return render(
    <MockedProvider mocks={[]} addTypename={false}>
      {lastDrawerArgs.children}
    </MockedProvider>,
  )
}

const codeInput = () =>
  screen.getByTestId(PRODUCT_DRAWER_CODE_TEST_ID).querySelector('input') as HTMLInputElement

describe('useProductCategoryDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    lastDrawerArgs = null
  })

  describe('GIVEN the drawer body is rendered', () => {
    it('THEN should render the shared page title header', () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer())
      renderDrawerBody()

      expect(screen.getByTestId(PAGE_TITLE_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(PAGE_TITLE_DESCRIPTION_TEST_ID)).not.toBeEmptyDOMElement()
    })
  })

  describe('GIVEN create mode (no productCategory argument)', () => {
    it('opens with the create title, form id, create-more control and create label', () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer())

      expect(mockOpen).toHaveBeenCalledTimes(1)
      expect(lastDrawerArgs?.title).toBe('text_1783622030703h5vhmp73muk')
      expect(lastDrawerArgs?.form?.id).toBe('product-drawer-form')
      expect(lastDrawerArgs?.closeOnSubmitSuccess).toBe(false)
      expect(lastDrawerArgs?.secondaryAction).toBeDefined()

      render(<>{lastDrawerArgs?.mainAction}</>)

      expect(screen.getByRole('button', { name: 'text_1783627031283r77bfefzbi7' })).toHaveAttribute(
        'type',
        'submit',
      )
    })

    it('creates the productCategory then closes, navigates to its details and toasts', async () => {
      const { result } = renderDrawerHook([createProductCategoryMockFactory()])

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.type(screen.getByPlaceholderText('text_17836270312839ylvd3gjr17'), 'Storage')

      await waitFor(() => expect(screen.getByDisplayValue('storage')).toBeInTheDocument())

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
      expect(mockNavigate).toHaveBeenCalledWith(
        '/product-catalog/product-categories/prod-1/overview',
      )
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: 'text_1783627031283k41jtu4styo',
      })
    })

    it('keeps the drawer open, resets the form and links the productCategory when create more is on', async () => {
      const { result } = renderDrawerHook([createProductCategoryMockFactory()])

      act(() => result.current.openDrawer())

      render(<>{lastDrawerArgs?.secondaryAction}</>)
      await userEvent.click(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID))

      renderDrawerBody()

      const nameInput = screen.getByPlaceholderText('text_17836270312839ylvd3gjr17')

      await userEvent.type(nameInput, 'Storage')
      await waitFor(() => expect(screen.getByDisplayValue('storage')).toBeInTheDocument())

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith({
          severity: 'success',
          message:
            'text_17836270312838hlfh44gw4i|Storage|/acme/product-catalog/product-categories/prod-1/overview',
        }),
      )
      expect(mockClose).not.toHaveBeenCalled()
      expect(mockNavigate).not.toHaveBeenCalled()

      // The form was reset for the next entry.
      await waitFor(() => expect(screen.queryByDisplayValue('Storage')).not.toBeInTheDocument())
    })

    it('escapes double quotes in the productCategory name interpolated into the linked toast', async () => {
      const { result } = renderDrawerHook([
        {
          request: { query: CreateProductCategoryDocument },
          variableMatcher: (vars) => vars?.input?.name === 'Storage "EU"',
          result: {
            data: {
              createProductCategory: {
                id: 'prod-1',
                name: 'Storage "EU"',
                code: 'storage_eu',
                description: null,
                invoiceDisplayName: null,
                attachedToPlanOrSubscription: false,
              },
            },
          },
        },
      ])

      act(() => result.current.openDrawer())

      render(<>{lastDrawerArgs?.secondaryAction}</>)
      await userEvent.click(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID))

      renderDrawerBody()

      await userEvent.type(
        screen.getByPlaceholderText('text_17836270312839ylvd3gjr17'),
        'Storage "EU"',
      )

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => {
        const [{ message }] = (addToast as jest.Mock).mock.calls[0]

        expect(message).toContain('Storage &quot;EU&quot;')
      })
    })

    it('surfaces a duplicate code under the code input and keeps the drawer open', async () => {
      const { result } = renderDrawerHook([
        createProductCategoryMockFactory({ data: null, errors: [duplicateCodeError] }),
      ])

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.type(screen.getByPlaceholderText('text_17836270312839ylvd3gjr17'), 'Storage')
      await waitFor(() => expect(screen.getByDisplayValue('storage')).toBeInTheDocument())

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() =>
        expect(screen.getByText('text_632a2d437e341dcc76817556')).toBeInTheDocument(),
      )
      expect(mockClose).not.toHaveBeenCalled()
      expect(addToast).not.toHaveBeenCalled()
    })

    it('toasts instead of failing silently when the rejection is on another field', async () => {
      const { result } = renderDrawerHook([
        createProductCategoryMockFactory({ data: null, errors: [otherFieldError] }),
      ])

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.type(screen.getByPlaceholderText('text_17836270312839ylvd3gjr17'), 'Storage')
      await waitFor(() => expect(screen.getByDisplayValue('storage')).toBeInTheDocument())

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() =>
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN edit mode (a productCategory argument)', () => {
    it('opens with the edit title, no create-more control and the save label', () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer(productCategoryFixture))

      expect(lastDrawerArgs?.title).toBe('text_1783627031283awv8tgambrd')
      expect(lastDrawerArgs?.secondaryAction).toBeUndefined()

      render(<>{lastDrawerArgs?.mainAction}</>)

      expect(screen.getByRole('button', { name: 'text_17295436903260tlyb1gp1i7' })).toHaveAttribute(
        'type',
        'submit',
      )
    })

    it('prefills the form with the productCategory values', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer(productCategoryFixture))
      renderDrawerBody()

      await waitFor(() => expect(screen.getByDisplayValue('Object storage')).toBeInTheDocument())
      expect(screen.getByDisplayValue('object_storage')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Base storage productCategory')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Storage')).toBeInTheDocument()
    })

    it('locks the code input when the productCategory is attached to a plan or subscription', async () => {
      const { result } = renderDrawerHook()

      act(() =>
        result.current.openDrawer({
          ...productCategoryFixture,
          attachedToPlanOrSubscription: true,
        }),
      )
      renderDrawerBody()

      await waitFor(() => expect(codeInput()).toBeDisabled())
    })

    it('keeps the code input editable when the productCategory is not attached', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer(productCategoryFixture))
      renderDrawerBody()

      await waitFor(() => expect(codeInput()).toBeEnabled())
    })

    it('updates the productCategory, closes the drawer and toasts without navigating', async () => {
      const { result } = renderDrawerHook([
        {
          request: { query: UpdateProductCategoryDocument },
          variableMatcher: (vars) =>
            vars?.input?.id === 'prod-1' &&
            vars?.input?.name === 'Object storage EU' &&
            vars?.input?.code === 'object_storage' &&
            vars?.input?.description === 'Base storage productCategory' &&
            vars?.input?.invoiceDisplayName === 'Storage',
          result: {
            data: {
              updateProductCategory: { ...productCategoryFixture, name: 'Object storage EU' },
            },
          },
        },
      ])

      act(() => result.current.openDrawer(productCategoryFixture))
      renderDrawerBody()

      const nameInput = await screen.findByDisplayValue('Object storage')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Object storage EU')

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: 'text_1783627031283gttzuphzl2o',
      })
      expect(mockNavigate).not.toHaveBeenCalled()
    })

    it('clears an emptied description by sending null instead of undefined', async () => {
      const updateVars = jest.fn()
      const { result } = renderDrawerHook([
        {
          request: { query: UpdateProductCategoryDocument },
          variableMatcher: (vars) => {
            updateVars(vars)
            return vars?.input?.id === 'prod-1'
          },
          result: {
            data: {
              updateProductCategory: { ...productCategoryFixture, description: null },
            },
          },
        },
      ])

      act(() => result.current.openDrawer(productCategoryFixture))
      renderDrawerBody()

      const descriptionInput = await screen.findByDisplayValue('Base storage productCategory')

      await userEvent.clear(descriptionInput)

      await act(async () => {
        await lastDrawerArgs?.form?.submit()
      })

      await waitFor(() =>
        expect(updateVars).toHaveBeenCalledWith(
          expect.objectContaining({
            input: expect.objectContaining({ description: null }),
          }),
        ),
      )
    })
  })

  describe('GIVEN the optional description field', () => {
    it('reveals and removes a prefilled description in edit mode', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer(productCategoryFixture))
      renderDrawerBody()

      const removeButton = await screen.findByTestId(PRODUCT_DRAWER_REMOVE_DESCRIPTION_TEST_ID)

      expect(screen.getByDisplayValue('Base storage productCategory')).toBeInTheDocument()

      await userEvent.click(removeButton)

      expect(screen.queryByDisplayValue('Base storage productCategory')).not.toBeInTheDocument()
      expect(screen.getByTestId(PRODUCT_DRAWER_SHOW_DESCRIPTION_TEST_ID)).toBeInTheDocument()

      await userEvent.click(screen.getByTestId(PRODUCT_DRAWER_SHOW_DESCRIPTION_TEST_ID))

      expect(screen.getByTestId(PRODUCT_DRAWER_REMOVE_DESCRIPTION_TEST_ID)).toBeInTheDocument()
    })

    it('toggles the description on then off in create mode', async () => {
      const { result } = renderDrawerHook()

      act(() => result.current.openDrawer())
      renderDrawerBody()

      await userEvent.click(await screen.findByTestId(PRODUCT_DRAWER_SHOW_DESCRIPTION_TEST_ID))

      expect(screen.getByTestId(PRODUCT_DRAWER_REMOVE_DESCRIPTION_TEST_ID)).toBeInTheDocument()

      await userEvent.click(screen.getByTestId(PRODUCT_DRAWER_REMOVE_DESCRIPTION_TEST_ID))

      expect(screen.getByTestId(PRODUCT_DRAWER_SHOW_DESCRIPTION_TEST_ID)).toBeInTheDocument()
    })
  })
})
