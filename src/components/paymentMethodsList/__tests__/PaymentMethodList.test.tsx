import { render } from '~/test-utils'

import { PaymentMethodsList } from '../PaymentMethodList'

const mockUsePaymentMethodsTableColumns = jest.fn()
const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('../usePaymentMethodsTableColumns', () => ({
  usePaymentMethodsTableColumns: (params: unknown) => {
    mockUsePaymentMethodsTableColumns(params)

    return { columns: [], actionColumn: () => undefined }
  },
}))

jest.mock('../DeletePaymentMethodDialog', () => ({
  useDeletePaymentMethodDialog: () => ({ openDeletePaymentMethodDialog: jest.fn() }),
}))

jest.mock('~/hooks/customer/useConnectionPaymentMethodsList', () => ({
  useConnectionPaymentMethodsList: () => ({
    data: [],
    loading: false,
    error: false,
    refetch: jest.fn(),
  }),
}))

describe('PaymentMethodsList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe.each([
    { granted: [], canSetDefault: false, canDelete: false },
    { granted: ['paymentMethodsUpdate'], canSetDefault: true, canDelete: false },
    { granted: ['paymentMethodsDelete'], canSetDefault: false, canDelete: true },
    {
      granted: ['paymentMethodsUpdate', 'paymentMethodsDelete'],
      canSetDefault: true,
      canDelete: true,
    },
  ])('GIVEN granted permissions $granted', ({ granted, canSetDefault, canDelete }) => {
    describe('WHEN the list renders', () => {
      it('THEN should gate set default and delete on their own permission', () => {
        mockHasPermissions.mockImplementation((permissions: string[]) =>
          granted.includes(permissions[0]),
        )

        render(<PaymentMethodsList customerId="customer-1" connectionId="connection-1" />)

        expect(mockUsePaymentMethodsTableColumns).toHaveBeenCalledWith(
          expect.objectContaining({ canSetDefault, canDelete }),
        )
      })
    })
  })
})
