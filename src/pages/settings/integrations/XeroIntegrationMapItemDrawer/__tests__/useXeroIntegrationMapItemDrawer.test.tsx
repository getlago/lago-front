import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { UserEvent } from '@testing-library/user-event'

import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { MappableTypeEnum } from '~/generated/graphql'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { render } from '~/test-utils'

import { XeroIntegrationMapItemDrawerProps } from '../types'
import { useXeroIntegrationMapItemDrawer } from '../useXeroIntegrationMapItemDrawer'

jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const { ComboBox } = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return { ComboBox: (props: ComboBoxProps) => <ComboBox {...props} virtualized={false} /> }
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
const mockCRUDArgs = jest.fn()

const mockItemsArgs = jest.fn()

const SEEDED_ITEM = { externalId: 'ext-1', externalName: 'Sales', externalAccountCode: '200' }
const OTHER_ITEM = { externalId: 'ext-2', externalName: 'Services', externalAccountCode: '300' }

const mockComboboxData = [SEEDED_ITEM, OTHER_ITEM].map((item) => ({
  label: `${item.externalName} (${item.externalAccountCode})`,
  description: item.externalId,
  value: stringifyOptionValue(item),
}))

jest.mock('../useXeroIntegrationMappingCRUD', () => ({
  useXeroIntegrationMappingCRUD: (...args: unknown[]) => {
    mockCRUDArgs(...args)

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

jest.mock('../useXeroIntegrationItems', () => ({
  useXeroIntegrationItems: (...args: unknown[]) => {
    mockItemsArgs(...args)

    return {
      items: mockComboboxData,
      isLoading: false,
      refresh: jest.fn(),
    }
  },
  useXeroIntegrationItemSearch: () => ({
    searchResults: [],
    isSearching: false,
    isLoading: false,
    search: undefined,
  }),
}))

const OPEN_BUTTON_TEST_ID = 'open-xero-map-item-drawer'
const INTEGRATION_ID = 'integration-1'
const DEFAULT_MAPPING_ID = 'mapping-default'

const DRAWER_PROPS: XeroIntegrationMapItemDrawerProps = {
  type: MappableTypeEnum.AddOn,
  integrationId: INTEGRATION_ID,
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: DEFAULT_MAPPING_ID,
      itemExternalId: SEEDED_ITEM.externalId,
      itemExternalName: SEEDED_ITEM.externalName,
      itemExternalCode: SEEDED_ITEM.externalAccountCode,
      lagoMappableId: 'addon-1',
      lagoMappableName: 'Add-on',
    },
  },
}

type DrawerPayload = FormDrawerProps

const TAX_DRAWER_PROPS: XeroIntegrationMapItemDrawerProps = {
  ...DRAWER_PROPS,
  type: MappableTypeEnum.Tax,
  itemMappings: {
    default: {
      itemId: DEFAULT_MAPPING_ID,
      itemExternalId: 'OUTPUT2',
      lagoMappableId: 'tax-1',
      lagoMappableName: 'VAT 20%',
    },
  },
}

const DrawerHost = ({ drawerProps }: { drawerProps: XeroIntegrationMapItemDrawerProps }) => {
  const { openDrawer } = useXeroIntegrationMapItemDrawer()

  return (
    <button data-test={OPEN_BUTTON_TEST_ID} onClick={() => openDrawer(drawerProps)}>
      open
    </button>
  )
}

const getComboBoxInput = (): HTMLInputElement =>
  document.querySelector('input[name="default.selectedElementValue"]') as HTMLInputElement

const openDrawerAndRenderBody = async (
  drawerProps = DRAWER_PROPS,
): Promise<{ payload: DrawerPayload; user: UserEvent }> => {
  const user = userEvent.setup({ pointerEventsCheck: 0 })

  render(<DrawerHost drawerProps={drawerProps} />)

  await user.click(screen.getByTestId(OPEN_BUTTON_TEST_ID))

  const payload = mockOpen.mock.calls.at(-1)?.[0] as DrawerPayload

  render(<>{payload.children}</>)

  return { payload, user }
}

const submit = async (payload: DrawerPayload): Promise<void> => {
  await act(async () => {
    await payload.form.submit()
  })
}

describe('useXeroIntegrationMapItemDrawer', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateMapping.mockResolvedValue({})
    mockUpdateMapping.mockResolvedValue({})
    mockDeleteMapping.mockResolvedValue({})
  })

  describe('GIVEN an existing mapping', () => {
    describe('WHEN the drawer opens', () => {
      it('THEN should preselect the mapped item', async () => {
        await openDrawerAndRenderBody()

        expect(getComboBoxInput()).toHaveValue('Sales (200)')
      })

      it('THEN should scope the CRUD hook to the opened type', async () => {
        await openDrawerAndRenderBody()

        expect(mockCRUDArgs).toHaveBeenCalledWith(MappableTypeEnum.AddOn)
      })

      it('THEN should scope the items query to the opened type and integration', async () => {
        await openDrawerAndRenderBody()

        expect(mockItemsArgs).toHaveBeenCalledWith(MappableTypeEnum.AddOn, INTEGRATION_ID)
      })
    })

    describe('WHEN another item is selected and the form is submitted', () => {
      it('THEN should update the mapping with the selected item', async () => {
        const { payload, user } = await openDrawerAndRenderBody()

        await user.click(getComboBoxInput())
        await user.click(await screen.findByRole('option', { name: /Services/ }))
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockUpdateMapping).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({
              id: DEFAULT_MAPPING_ID,
              externalId: OTHER_ITEM.externalId,
              externalName: OTHER_ITEM.externalName,
              externalAccountCode: OTHER_ITEM.externalAccountCode,
            }),
          },
        })
      })
    })

    describe('WHEN the selection is cleared and the form is submitted', () => {
      it('THEN should delete the mapping', async () => {
        const { payload, user } = await openDrawerAndRenderBody()

        await user.click(
          document.querySelector('.MuiAutocomplete-clearIndicator') as HTMLButtonElement,
        )
        await submit(payload)

        await waitFor(() => expect(mockClose).toHaveBeenCalled())
        expect(mockDeleteMapping).toHaveBeenCalledWith({
          variables: { input: { id: DEFAULT_MAPPING_ID } },
        })
      })
    })
  })

  describe('GIVEN a tax mapping', () => {
    it('THEN should show the tax type without loading the Xero items', async () => {
      await openDrawerAndRenderBody(TAX_DRAWER_PROPS)

      expect(getComboBoxInput()).toHaveValue('OUTPUT2')
      expect(mockItemsArgs).toHaveBeenCalledWith(MappableTypeEnum.Tax, undefined)
    })

    it('THEN should save the typed tax type in uppercase', async () => {
      const { payload, user } = await openDrawerAndRenderBody(TAX_DRAWER_PROPS)

      await user.clear(getComboBoxInput())
      await user.type(getComboBoxInput(), ' zeroRatedOutput ')
      await submit(payload)

      await waitFor(() => expect(mockClose).toHaveBeenCalled())
      expect(mockUpdateMapping).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            id: DEFAULT_MAPPING_ID,
            mappableType: MappableTypeEnum.Tax,
            mappableId: 'tax-1',
            externalId: 'ZERORATEDOUTPUT',
          }),
        },
      })
    })

    it('THEN should not save a value that is not a tax type code', async () => {
      const { payload, user } = await openDrawerAndRenderBody(TAX_DRAWER_PROPS)

      await user.clear(getComboBoxInput())
      await user.type(getComboBoxInput(), '20% VAT')
      await submit(payload)

      expect(await screen.findByText(/Enter a valid tax type code/)).toBeInTheDocument()
      expect(mockUpdateMapping).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })

    it('THEN should create the mapping when the tax has none', async () => {
      const { payload, user } = await openDrawerAndRenderBody({
        ...TAX_DRAWER_PROPS,
        itemMappings: {
          default: {
            itemId: null,
            itemExternalId: null,
            lagoMappableId: 'tax-1',
            lagoMappableName: 'VAT 20%',
          },
        },
      })

      await user.type(getComboBoxInput(), 'OUTPUT2')
      await submit(payload)

      await waitFor(() => expect(mockClose).toHaveBeenCalled())
      expect(mockCreateMapping).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            mappableType: MappableTypeEnum.Tax,
            mappableId: 'tax-1',
            externalId: 'OUTPUT2',
          }),
        },
      })
    })

    it('THEN should delete the mapping when the field is cleared', async () => {
      const { payload, user } = await openDrawerAndRenderBody(TAX_DRAWER_PROPS)

      await user.clear(getComboBoxInput())
      await submit(payload)

      await waitFor(() => expect(mockClose).toHaveBeenCalled())
      expect(mockDeleteMapping).toHaveBeenCalledWith({
        variables: { input: { id: DEFAULT_MAPPING_ID } },
      })
    })
  })
})
