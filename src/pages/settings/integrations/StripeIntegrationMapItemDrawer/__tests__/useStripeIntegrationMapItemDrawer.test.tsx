import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'

import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { toStripeOption } from '../toStripeOption'
import { StripeIntegrationMapItemDrawerProps } from '../types'
import { useStripeIntegrationMapItemDrawer } from '../useStripeIntegrationMapItemDrawer'

jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const { ComboBox } = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return { ComboBox: (props: ComboBoxProps) => <ComboBox {...props} virtualized={false} /> }
})

const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

const mockOpen = jest.fn()
const mockClose = jest.fn()

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

const mockCreateCollectionMapping = jest.fn()
const mockUpdateCollectionMapping = jest.fn()
const mockDeleteCollectionMapping = jest.fn()
const mockCreateMapping = jest.fn()
const mockUpdateMapping = jest.fn()
const mockDeleteMapping = jest.fn()

jest.mock('../useStripeIntegrationMappingCRUD', () => ({
  useStripeIntegrationMappingCRUD: () => ({
    createCollectionMapping: mockCreateCollectionMapping,
    createMapping: mockCreateMapping,
    deleteCollectionMapping: mockDeleteCollectionMapping,
    deleteMapping: mockDeleteMapping,
    updateCollectionMapping: mockUpdateCollectionMapping,
    updateMapping: mockUpdateMapping,
  }),
}))

const mockItemsArgs = jest.fn()

const MAPPED_PRODUCT = { externalId: 'prod_credits', externalName: 'Lago credits' }
const OTHER_PRODUCT = { externalId: 'prod_wallet', externalName: 'Wallet top-up' }

const mockComboboxData = [MAPPED_PRODUCT, OTHER_PRODUCT].map((product) => toStripeOption(product))

jest.mock('../useStripeIntegrationItems', () => ({
  useStripeIntegrationItems: (...args: unknown[]) => {
    mockItemsArgs(...args)

    return {
      items: mockComboboxData,
      isLoading: false,
      reloadOutcome: undefined,
      refresh: jest.fn(),
    }
  },
  useStripeIntegrationItemSearch: () => ({
    searchResults: [],
    isSearching: false,
    isLoading: false,
    search: undefined,
  }),
}))

const OPEN_BUTTON_TEST_ID = 'open-stripe-map-item-drawer'
const INTEGRATION_ID = 'invoicing-integration-1'
const MAPPING_ID = 'mapping-prepaid-credits'

const TITLE = 'Map the prepaid credits fee with a Stripe item'
const DESCRIPTION =
  'To link Lago prepaid credits with Stripe, please define the corresponding product from your Stripe account.'

// What the default list gives when the prepaid credits row is clicked.
const MAPPED_DRAWER_PROPS: StripeIntegrationMapItemDrawerProps = {
  type: MappingTypeEnum.PrepaidCredit,
  integrationId: INTEGRATION_ID,
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: MAPPING_ID,
      itemExternalId: MAPPED_PRODUCT.externalId,
      itemExternalName: MAPPED_PRODUCT.externalName,
      itemExternalCode: undefined,
    },
  },
}

const UNMAPPED_DRAWER_PROPS: StripeIntegrationMapItemDrawerProps = {
  ...MAPPED_DRAWER_PROPS,
  itemMappings: {
    default: {
      itemId: null,
      itemExternalId: null,
      itemExternalName: undefined,
      itemExternalCode: undefined,
    },
  },
}

const PRODUCT_MAPPING_ID = 'mapping-product'

// What the products list gives when a product row is clicked.
const MAPPED_PRODUCT_DRAWER_PROPS: StripeIntegrationMapItemDrawerProps = {
  type: MappableTypeEnum.Product,
  integrationId: INTEGRATION_ID,
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: PRODUCT_MAPPING_ID,
      itemExternalId: MAPPED_PRODUCT.externalId,
      itemExternalName: MAPPED_PRODUCT.externalName,
      itemExternalCode: undefined,
      lagoMappableId: 'product-1',
      lagoMappableName: 'API calls',
    },
  },
}

const UNMAPPED_PRODUCT_DRAWER_PROPS: StripeIntegrationMapItemDrawerProps = {
  ...MAPPED_PRODUCT_DRAWER_PROPS,
  itemMappings: {
    default: {
      itemId: null,
      itemExternalId: null,
      itemExternalName: undefined,
      itemExternalCode: undefined,
      lagoMappableId: 'product-1',
      lagoMappableName: 'API calls',
    },
  },
}

const DrawerHost = ({ drawerProps }: { drawerProps: StripeIntegrationMapItemDrawerProps }) => {
  const { openDrawer } = useStripeIntegrationMapItemDrawer()

  return (
    <button data-test={OPEN_BUTTON_TEST_ID} onClick={() => openDrawer(drawerProps)}>
      open
    </button>
  )
}

const getComboBoxInput = (): HTMLInputElement =>
  document.querySelector('input[name="default.selectedElementValue"]') as HTMLInputElement

const openDrawerAndRenderBody = async (
  drawerProps: StripeIntegrationMapItemDrawerProps = MAPPED_DRAWER_PROPS,
): Promise<{ payload: FormDrawerProps; user: UserEvent }> => {
  const user = userEvent.setup({ pointerEventsCheck: 0 })

  render(<DrawerHost drawerProps={drawerProps} />)

  await user.click(screen.getByTestId(OPEN_BUTTON_TEST_ID))

  const payload = mockOpen.mock.calls.at(-1)?.[0] as FormDrawerProps

  render(<>{payload.children}</>)

  return { payload, user }
}

const submit = async (payload: FormDrawerProps): Promise<void> => {
  await act(async () => {
    await payload.form.submit()
  })
}

const selectOtherProduct = async (user: UserEvent): Promise<void> => {
  await user.click(getComboBoxInput())
  await user.click(await screen.findByRole('option', { name: /Wallet top-up/ }))
}

describe('useStripeIntegrationMapItemDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateCollectionMapping.mockResolvedValue({
      data: { createIntegrationCollectionMapping: { id: MAPPING_ID } },
    })
    mockUpdateCollectionMapping.mockResolvedValue({})
    mockDeleteCollectionMapping.mockResolvedValue({})
    mockCreateMapping.mockResolvedValue({
      data: { createIntegrationMapping: { id: PRODUCT_MAPPING_ID } },
    })
    mockUpdateMapping.mockResolvedValue({})
    mockDeleteMapping.mockResolvedValue({})
  })

  describe('GIVEN the prepaid credits are mapped', () => {
    describe('WHEN the drawer opens', () => {
      it('THEN should name the mapping and preselect the mapped product', async () => {
        const { payload } = await openDrawerAndRenderBody()

        expect(payload.title).toBe(TITLE)
        expect(screen.getByText(TITLE)).toBeInTheDocument()
        expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()
        expect(getComboBoxInput()).toHaveValue('Lago credits')
      })

      // A Stripe mapping holds for the whole organization.
      it('THEN should show one field, without the sections per billing entity', async () => {
        await openDrawerAndRenderBody()

        expect(document.querySelectorAll('input[name$="selectedElementValue"]')).toHaveLength(1)
        expect(screen.queryByText('Default mapping')).not.toBeInTheDocument()
        expect(screen.queryByText('Mapping per billing entities')).not.toBeInTheDocument()
        expect(screen.queryByRole('tab')).not.toBeInTheDocument()
      })

      it('THEN should read the products of the invoicing integration', async () => {
        await openDrawerAndRenderBody()

        expect(mockItemsArgs).toHaveBeenCalledWith(INTEGRATION_ID)
      })
    })

    describe('WHEN another product is selected and the form is submitted', () => {
      it('THEN should change the mapping to that product, sending no account code', async () => {
        const { payload, user } = await openDrawerAndRenderBody()

        await selectOtherProduct(user)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockUpdateCollectionMapping).toHaveBeenCalledWith({
          variables: {
            input: {
              id: MAPPING_ID,
              integrationId: INTEGRATION_ID,
              mappingType: MappingTypeEnum.PrepaidCredit,
              externalId: OTHER_PRODUCT.externalId,
              externalName: OTHER_PRODUCT.externalName,
            },
          },
        })
        expect(mockAddToast).toHaveBeenCalledWith(
          expect.objectContaining({
            severity: 'success',
            message: 'Lago item successfully mapped',
          }),
        )
      })
    })

    describe('WHEN the selection is cleared and the form is submitted', () => {
      it('THEN should remove the mapping', async () => {
        const { payload, user } = await openDrawerAndRenderBody()

        await user.click(
          document.querySelector('.MuiAutocomplete-clearIndicator') as HTMLButtonElement,
        )
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockDeleteCollectionMapping).toHaveBeenCalledWith({
          variables: { input: { id: MAPPING_ID } },
        })
        expect(mockUpdateCollectionMapping).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the API refuses the change', () => {
      it('THEN should keep the drawer open, with no success message', async () => {
        mockUpdateCollectionMapping.mockResolvedValue({
          errors: [{ message: 'Unprocessable Entity' }],
        })
        const { payload, user } = await openDrawerAndRenderBody()

        await selectOtherProduct(user)
        await submit(payload)

        expect(mockUpdateCollectionMapping).toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
        expect(mockAddToast).not.toHaveBeenCalled()
        expect(getComboBoxInput()).toHaveValue('Wallet top-up')
      })
    })
  })

  describe('GIVEN the prepaid credits are not mapped', () => {
    describe('WHEN the drawer opens', () => {
      it('THEN should start with no product selected', async () => {
        await openDrawerAndRenderBody(UNMAPPED_DRAWER_PROPS)

        expect(getComboBoxInput()).toHaveValue('')
      })
    })

    describe('WHEN a product is selected and the form is submitted', () => {
      it('THEN should create the mapping for the organization, with the id and name only', async () => {
        const { payload, user } = await openDrawerAndRenderBody(UNMAPPED_DRAWER_PROPS)

        await selectOtherProduct(user)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockCreateCollectionMapping).toHaveBeenCalledWith({
          variables: {
            input: {
              integrationId: INTEGRATION_ID,
              mappingType: MappingTypeEnum.PrepaidCredit,
              externalId: OTHER_PRODUCT.externalId,
              externalName: OTHER_PRODUCT.externalName,
            },
          },
        })
      })
    })

    describe('WHEN the form is submitted with no product', () => {
      it('THEN should close without creating a mapping', async () => {
        const { payload } = await openDrawerAndRenderBody(UNMAPPED_DRAWER_PROPS)

        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockCreateCollectionMapping).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a product that is mapped', () => {
    describe('WHEN the drawer opens', () => {
      it('THEN should name the product and preselect its Stripe product', async () => {
        const { payload } = await openDrawerAndRenderBody(MAPPED_PRODUCT_DRAWER_PROPS)

        expect(payload.title).toBe('Map API calls with a Stripe item')
        expect(
          screen.getByText(
            'To link this product with Stripe, define the corresponding item in your Stripe account.',
          ),
        ).toBeInTheDocument()
        expect(getComboBoxInput()).toHaveValue('Lago credits')
      })
    })

    describe('WHEN another Stripe product is selected and the form is submitted', () => {
      it('THEN should change the mapping of that product, sending no account code', async () => {
        const { payload, user } = await openDrawerAndRenderBody(MAPPED_PRODUCT_DRAWER_PROPS)

        await selectOtherProduct(user)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockUpdateMapping).toHaveBeenCalledWith({
          variables: {
            input: {
              id: PRODUCT_MAPPING_ID,
              integrationId: INTEGRATION_ID,
              mappableType: MappableTypeEnum.Product,
              mappableId: 'product-1',
              externalId: OTHER_PRODUCT.externalId,
              externalName: OTHER_PRODUCT.externalName,
            },
          },
        })
        expect(mockUpdateCollectionMapping).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the selection is cleared and the form is submitted', () => {
      it('THEN should remove the mapping of that product', async () => {
        const { payload, user } = await openDrawerAndRenderBody(MAPPED_PRODUCT_DRAWER_PROPS)

        await user.click(
          document.querySelector('.MuiAutocomplete-clearIndicator') as HTMLButtonElement,
        )
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockDeleteMapping).toHaveBeenCalledWith({
          variables: { input: { id: PRODUCT_MAPPING_ID } },
        })
        expect(mockDeleteCollectionMapping).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a product that is not mapped', () => {
    describe('WHEN a Stripe product is selected and the form is submitted', () => {
      it('THEN should map the product for the organization, with the id and name only', async () => {
        const { payload, user } = await openDrawerAndRenderBody(UNMAPPED_PRODUCT_DRAWER_PROPS)

        await selectOtherProduct(user)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockCreateMapping).toHaveBeenCalledWith({
          variables: {
            input: {
              integrationId: INTEGRATION_ID,
              mappableType: MappableTypeEnum.Product,
              mappableId: 'product-1',
              externalId: OTHER_PRODUCT.externalId,
              externalName: OTHER_PRODUCT.externalName,
            },
          },
        })
        expect(mockCreateCollectionMapping).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the drawer is opened again on another mapping', () => {
    it('THEN should show that mapping, not the one of the first opening', async () => {
      const user = userEvent.setup({ pointerEventsCheck: 0 })
      const { rerender } = render(<DrawerHost drawerProps={MAPPED_DRAWER_PROPS} />)

      await user.click(screen.getByTestId(OPEN_BUTTON_TEST_ID))
      rerender(<DrawerHost drawerProps={UNMAPPED_DRAWER_PROPS} />)
      await user.click(screen.getByTestId(OPEN_BUTTON_TEST_ID))

      const payload = mockOpen.mock.calls.at(-1)?.[0] as FormDrawerProps

      render(<>{payload.children}</>)

      expect(getComboBoxInput()).toHaveValue('')
    })
  })
})
