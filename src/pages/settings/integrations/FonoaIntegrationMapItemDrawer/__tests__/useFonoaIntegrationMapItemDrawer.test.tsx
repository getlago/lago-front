import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'

import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { MappableTypeEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { toFonoaOption } from '../toFonoaOption'
import { FonoaIntegrationMapItemDrawerProps } from '../types'
import { useFonoaIntegrationMapItemDrawer } from '../useFonoaIntegrationMapItemDrawer'

jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const { ComboBox } = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return { ComboBox: (props: ComboBoxProps) => <ComboBox {...props} virtualized={false} /> }
})

const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

const mockSubmitMappings = jest.fn()

jest.mock('~/pages/settings/integrations/IntegrationMapItemDrawer', () => {
  const actual = jest.requireActual('~/pages/settings/integrations/IntegrationMapItemDrawer')

  return {
    ...actual,
    submitIntegrationMapItemMappings: (...args: unknown[]) =>
      mockSubmitMappings(...args) ?? actual.submitIntegrationMapItemMappings(...args),
  }
})

const mockOpen = jest.fn()
const mockClose = jest.fn()

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

const mockCreateMapping = jest.fn()
const mockUpdateMapping = jest.fn()
const mockDeleteMapping = jest.fn()
const mockCUDArgs = jest.fn()
const mockItemsArgs = jest.fn()

const SEEDED_TAX_CODE = { externalId: 'TC-1', externalName: 'Standard rate' }
const UNNAMED_TAX_CODE = { externalId: 'TC-2', externalName: null }

const mockComboboxData = [SEEDED_TAX_CODE, UNNAMED_TAX_CODE].map((item) => toFonoaOption(item))

jest.mock('../useFonoaIntegrationMappingCUD', () => ({
  useFonoaIntegrationMappingCUD: (...args: unknown[]) => {
    mockCUDArgs(...args)

    return {
      createCollectionMapping: jest.fn(),
      createMapping: mockCreateMapping,
      deleteCollectionMapping: jest.fn(),
      deleteMapping: mockDeleteMapping,
      updateCollectionMapping: jest.fn(),
      updateMapping: mockUpdateMapping,
    }
  },
}))

jest.mock('../useFonoaIntegrationItems', () => ({
  useFonoaIntegrationItems: (...args: unknown[]) => {
    mockItemsArgs(...args)

    return { items: mockComboboxData, isLoading: false }
  },
  useFonoaIntegrationItemSearch: () => ({
    searchResults: [],
    isSearching: false,
    isLoading: false,
    search: undefined,
  }),
}))

const OPEN_BUTTON_TEST_ID = 'open-fonoa-map-item-drawer'
const INTEGRATION_ID = 'integration-1'
const DEFAULT_MAPPING_ID = 'mapping-default'
const INVALID_TAX_CODE_MESSAGE = 'This tax category is not in the list imported from Fonoa.'

const DRAWER_PROPS: FonoaIntegrationMapItemDrawerProps = {
  type: MappableTypeEnum.BillableMetric,
  integrationId: INTEGRATION_ID,
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: DEFAULT_MAPPING_ID,
      itemExternalId: SEEDED_TAX_CODE.externalId,
      itemExternalName: SEEDED_TAX_CODE.externalName,
      lagoMappableId: 'bm-1',
      lagoMappableName: 'Metric',
    },
  },
}

const UNMAPPED_DRAWER_PROPS: FonoaIntegrationMapItemDrawerProps = {
  ...DRAWER_PROPS,
  itemMappings: {
    default: {
      itemId: null,
      itemExternalId: null,
      itemExternalName: undefined,
      lagoMappableId: 'bm-1',
      lagoMappableName: 'Metric',
    },
  },
}

const DrawerHost = ({ drawerProps }: { drawerProps: FonoaIntegrationMapItemDrawerProps }) => {
  const { openDrawer } = useFonoaIntegrationMapItemDrawer()

  return (
    <button data-test={OPEN_BUTTON_TEST_ID} onClick={() => openDrawer(drawerProps)}>
      open
    </button>
  )
}

const getComboBoxInput = (): HTMLInputElement | null =>
  document.querySelector('input[name="default.selectedElementValue"]')

const openDrawerAndRenderBody = async (
  drawerProps: FonoaIntegrationMapItemDrawerProps = DRAWER_PROPS,
): Promise<{ payload: FormDrawerProps; user: UserEvent }> => {
  const user = userEvent.setup({ pointerEventsCheck: 0 })

  render(<DrawerHost drawerProps={drawerProps} />)

  await user.click(screen.getByTestId(OPEN_BUTTON_TEST_ID))

  const payload: FormDrawerProps = mockOpen.mock.calls.at(-1)?.[0]

  render(<>{payload.children}</>)

  return { payload, user }
}

const selectTaxCode = async (user: UserEvent, name: RegExp): Promise<void> => {
  const input = getComboBoxInput()

  if (!input) throw new Error('The tax code input is not rendered')

  await user.click(input)
  await user.click(await screen.findByRole('option', { name }))
}

const submit = async (payload: FormDrawerProps): Promise<void> => {
  await act(async () => {
    await payload.form.submit()
  })
}

describe('useFonoaIntegrationMapItemDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateMapping.mockResolvedValue({})
    mockUpdateMapping.mockResolvedValue({})
    mockDeleteMapping.mockResolvedValue({})
  })

  describe('GIVEN an existing mapping', () => {
    describe('WHEN the drawer opens', () => {
      it('THEN should preselect the mapped tax code by its name', async () => {
        await openDrawerAndRenderBody()

        expect(getComboBoxInput()).toHaveValue('Standard rate')
      })

      it('THEN should scope the mapping hook and the tax codes query to the opened drawer', async () => {
        await openDrawerAndRenderBody()

        expect(mockCUDArgs).toHaveBeenCalledWith(MappableTypeEnum.BillableMetric)
        expect(mockItemsArgs).toHaveBeenCalledWith(INTEGRATION_ID)
      })

      it('THEN should let the drawer close only after a successful save', async () => {
        const { payload } = await openDrawerAndRenderBody()

        expect(payload.closeOnSubmitSuccess).toBe(false)
        expect(payload.shouldPromptOnClose?.()).toBe(false)
      })
    })

    describe('WHEN another tax code is selected and the form is submitted', () => {
      it('THEN should update the mapping, toast and close', async () => {
        const { payload, user } = await openDrawerAndRenderBody()

        await selectTaxCode(user, /TC-2/)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockUpdateMapping).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({
              id: DEFAULT_MAPPING_ID,
              integrationId: INTEGRATION_ID,
              mappableType: MappableTypeEnum.BillableMetric,
              mappableId: 'bm-1',
              externalId: UNNAMED_TAX_CODE.externalId,
            }),
          },
        })
        expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN the selection is cleared and the form is submitted', () => {
      it('THEN should delete the mapping', async () => {
        const { payload, user } = await openDrawerAndRenderBody()
        const clearButton = document.querySelector('.MuiAutocomplete-clearIndicator')

        if (!(clearButton instanceof HTMLElement)) throw new Error('No clear button')

        await user.click(clearButton)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockDeleteMapping).toHaveBeenCalledWith({
          variables: { input: { id: DEFAULT_MAPPING_ID } },
        })
      })
    })

    describe('WHEN nothing changed and the form is submitted', () => {
      it('THEN should close without any mutation', async () => {
        const { payload } = await openDrawerAndRenderBody()

        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockCreateMapping).not.toHaveBeenCalled()
        expect(mockUpdateMapping).not.toHaveBeenCalled()
        expect(mockDeleteMapping).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN an unmapped billable metric', () => {
    describe('WHEN a tax code is selected and the form is submitted', () => {
      it('THEN should create the mapping with the tax code', async () => {
        const { payload, user } = await openDrawerAndRenderBody(UNMAPPED_DRAWER_PROPS)

        await selectTaxCode(user, /Standard rate/)
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockCreateMapping).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({
              integrationId: INTEGRATION_ID,
              mappableType: MappableTypeEnum.BillableMetric,
              mappableId: 'bm-1',
              externalId: SEEDED_TAX_CODE.externalId,
            }),
          },
        })
      })
    })
  })

  describe('GIVEN lago-api refuses the tax code of a billing entity', () => {
    const refusal = (billingEntityKey: string) => ({
      success: false,
      itemMappings: DRAWER_PROPS.itemMappings,
      errorsPerBillingEntity: {
        [billingEntityKey]: [
          {
            message: 'Unprocessable Entity',
            extensions: { details: { externalId: ['value_is_invalid'] } },
          },
        ],
      },
    })

    describe('WHEN its field is not on screen', () => {
      it('THEN should show the refusal as a danger toast and keep the drawer open', async () => {
        mockSubmitMappings.mockResolvedValueOnce(refusal('billing-entity-2'))
        const { payload } = await openDrawerAndRenderBody()

        await submit(payload)

        expect(mockAddToast).toHaveBeenCalledWith({
          message: INVALID_TAX_CODE_MESSAGE,
          severity: 'danger',
        })
        expect(mockClose).not.toHaveBeenCalled()
      })
    })

    describe('WHEN its field is on screen', () => {
      it('THEN should show the error on the field without a toast', async () => {
        mockSubmitMappings.mockResolvedValueOnce(refusal('default'))
        const { payload } = await openDrawerAndRenderBody()

        await submit(payload)

        expect(await screen.findByText(INVALID_TAX_CODE_MESSAGE)).toBeInTheDocument()
        expect(mockAddToast).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
      })
    })
  })
})
