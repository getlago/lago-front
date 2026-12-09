import { fireEvent, screen } from '@testing-library/react'

import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { render } from '~/test-utils'

import InvoiceSections from '../InvoiceSections'

const DELETE_LABEL = 'text_1732638001460kdzkctjfegi'

const mockOpenDeleteCustomSectionDialog = jest.fn()
let mockGrantedPermissions: string[] = []

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: (permissions: string[]) =>
      permissions.every((permission) => mockGrantedPermissions.includes(permission)),
  }),
}))

jest.mock('~/components/settings/invoices/DeleteCustomSectionDialog', () => ({
  useDeleteCustomSectionDialog: () => ({
    openDeleteCustomSectionDialog: mockOpenDeleteCustomSectionDialog,
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetOrganizationSettingsInvoiceSectionsQuery: () => ({
    data: {
      invoiceCustomSections: {
        collection: [{ id: 'section-1', name: 'Bank details', code: 'bank_details' }],
        metadata: { currentPage: 1, totalPages: 1, totalCount: 1 },
      },
    },
    loading: false,
    error: undefined,
  }),
  useGetOrganizationSettingsPricingUnitsQuery: () => ({
    data: undefined,
    loading: false,
    error: undefined,
  }),
}))

const openSectionActions = (): void => {
  fireEvent.click(screen.getAllByTestId(OPEN_ACTION_BUTTON_TEST_ID)[0])
}

const getAction = async (label: string): Promise<HTMLElement> =>
  (await screen.findByText(label)).closest('button, a') as HTMLElement

describe('InvoiceSections', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN a member without invoiceCustomSectionsDelete', () => {
    beforeEach(() => {
      mockGrantedPermissions = ['invoiceCustomSectionsUpdate']
    })

    it('THEN the delete action is disabled', async () => {
      render(<InvoiceSections />)

      openSectionActions()

      expect(await getAction(DELETE_LABEL)).toBeDisabled()
    })
  })

  describe('GIVEN a member with invoiceCustomSectionsDelete', () => {
    beforeEach(() => {
      mockGrantedPermissions = ['invoiceCustomSectionsUpdate', 'invoiceCustomSectionsDelete']
    })

    it('THEN the delete action opens the delete dialog', async () => {
      render(<InvoiceSections />)

      openSectionActions()

      const deleteAction = await getAction(DELETE_LABEL)

      expect(deleteAction).toBeEnabled()
      fireEvent.click(deleteAction)

      expect(mockOpenDeleteCustomSectionDialog).toHaveBeenCalledWith({ id: 'section-1' })
    })
  })
})
