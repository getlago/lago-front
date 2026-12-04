import { act, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { initializeTranslations } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CountryCode } from '~/generated/graphql'
import { render } from '~/test-utils'

import { BillingInformation } from '../../../common/types'
import {
  BILLING_INFORMATION_FORM_ID,
  useBillingInformationDrawer,
} from '../useBillingInformationDrawer'

let lastDrawerArgs: FormDrawerProps | null = null
const mockOpen = jest.fn((args: FormDrawerProps) => {
  lastDrawerArgs = args
})
const mockClose = jest.fn()
const mockUpdateBillingInformation = jest.fn()
const mockAddToast = jest.fn()
const mockOnSaved = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose, update: jest.fn() }),
}))

jest.mock('~/components/form/ComboBox', () => {
  const actual = jest.requireActual<typeof import('~/components/form/ComboBox')>(
    '~/components/form/ComboBox',
  )

  return {
    ...actual,
    ComboBox: (props: ComponentProps<typeof actual.ComboBox>) => (
      <actual.ComboBox {...props} virtualized={false} />
    ),
  }
})

jest.mock('~/core/form/scrollToFirstInputError', () => ({
  scrollToFirstInputError: jest.fn(),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('../../../common/billingApi', () => ({
  ...jest.requireActual('../../../common/billingApi'),
  updateBillingInformation: (...args: unknown[]) => mockUpdateBillingInformation(...args),
}))

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legalName: 'Acme Analytics, Inc.',
  taxIdentificationNumber: '12-3456789',
  email: 'billing@acme.example',
  addressLine1: '500 Market Street',
  addressLine2: 'Suite 400',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: CountryCode.Us,
}

const EMAIL_ONLY: BillingInformation = {
  name: null,
  legalName: null,
  taxIdentificationNumber: null,
  email: 'billing@acme.example',
  addressLine1: null,
  addressLine2: null,
  zipcode: null,
  city: null,
  state: null,
  country: null,
}

const validationError = (errorDetails: Record<string, string[]>): SelfServeApiError =>
  new SelfServeApiError({
    serviceName: 'billing-accounts',
    status: 422,
    code: 'validation_errors',
    errorDetails,
  })

const openDrawer = (information: BillingInformation): void => {
  const { result } = renderHook(() => useBillingInformationDrawer({ onSaved: mockOnSaved }))

  act(() => {
    result.current.openDrawer(information)
  })

  if (!lastDrawerArgs?.children) throw new Error('Drawer was not opened')

  render(<>{lastDrawerArgs.children}</>)
}

const inputNamed = (name: string): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`)

  if (!input) throw new Error(`No input named ${name}`)

  return input
}

const replaceValue = async (name: string, value: string): Promise<void> => {
  await userEvent.clear(inputNamed(name))
  await userEvent.type(inputNamed(name), value)
}

const selectCountry = async (country: CountryCode): Promise<void> => {
  await userEvent.click(inputNamed('country').closest('.MuiInputBase-root') as HTMLElement)

  const option = await waitFor(() => {
    const radio = document.querySelector(`input[type="radio"][value="${country}"]`)

    expect(radio).toBeInTheDocument()

    return radio?.closest('.MuiAutocomplete-option') as HTMLElement
  })

  await userEvent.click(option)
}

const submit = async (): Promise<void> => {
  await act(async () => {
    await lastDrawerArgs?.form.submit()
  })
}

describe('useBillingInformationDrawer', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    lastDrawerArgs = null
  })

  describe('GIVEN the drawer is opened', () => {
    it('THEN should open a form drawer that decides itself when to close', () => {
      openDrawer(INFORMATION)

      expect(mockOpen).toHaveBeenCalledTimes(1)
      expect(lastDrawerArgs?.title).toBe('Edit billing information')
      expect(lastDrawerArgs?.form.id).toBe(BILLING_INFORMATION_FORM_ID)
      expect(lastDrawerArgs?.closeOnSubmitSuccess).toBe(false)
      expect(lastDrawerArgs?.cancelOrCloseText).toBe('cancel')
      expect(lastDrawerArgs?.shouldPromptOnClose?.()).toBe(false)
    })

    it('THEN should fill every field with the current values', () => {
      openDrawer(INFORMATION)

      expect(inputNamed('name')).toHaveValue('Acme Analytics')
      expect(inputNamed('legalName')).toHaveValue('Acme Analytics, Inc.')
      expect(inputNamed('taxIdentificationNumber')).toHaveValue('12-3456789')
      expect(inputNamed('email')).toHaveValue('billing@acme.example')
      expect(inputNamed('addressLine1')).toHaveValue('500 Market Street')
      expect(inputNamed('addressLine2')).toHaveValue('Suite 400')
      expect(inputNamed('zipcode')).toHaveValue('94105')
      expect(inputNamed('city')).toHaveValue('San Francisco')
      expect(inputNamed('state')).toHaveValue('CA')
      expect(inputNamed('country')).toHaveValue('United States of America')
    })

    it('WHEN a field is edited THEN closing should ask to confirm', async () => {
      openDrawer(INFORMATION)

      await replaceValue('name', 'Acme Labs')

      expect(lastDrawerArgs?.shouldPromptOnClose?.()).toBe(true)
    })
  })

  describe('GIVEN billing-accounts saves the edits', () => {
    it('THEN should send the drawer fields, show the saved values, close and toast', async () => {
      const saved: BillingInformation = { ...INFORMATION, name: 'Acme Labs' }

      mockUpdateBillingInformation.mockResolvedValue(saved)
      openDrawer(INFORMATION)

      await replaceValue('name', 'Acme Labs')
      await submit()

      expect(mockUpdateBillingInformation).toHaveBeenCalledWith('production-id', saved)
      expect(mockOnSaved).toHaveBeenCalledWith(saved)
      expect(mockClose).toHaveBeenCalledTimes(1)
      expect(scrollToFirstInputError).not.toHaveBeenCalled()
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'success',
        translateKey: 'text_1796405859947nz7uufjxjhf',
      })
    })

    it('WHEN the fields were empty and a country is picked THEN should send it with the blanks', async () => {
      mockUpdateBillingInformation.mockResolvedValue({ ...EMAIL_ONLY, country: CountryCode.Fr })
      openDrawer(EMAIL_ONLY)

      await selectCountry(CountryCode.Fr)
      await submit()

      expect(mockUpdateBillingInformation).toHaveBeenCalledWith('production-id', {
        name: '',
        legalName: '',
        taxIdentificationNumber: '',
        email: 'billing@acme.example',
        addressLine1: '',
        addressLine2: '',
        zipcode: '',
        city: '',
        state: '',
        country: CountryCode.Fr,
      })
      expect(mockClose).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN billing-accounts refuses some fields', () => {
    beforeEach(() => {
      mockUpdateBillingInformation.mockRejectedValue(
        validationError({
          email: ['invalid_email_format'],
          address_line1: ['value_is_too_long'],
          city: ['value_is_too_long'],
          country: ['not_a_valid_country_code'],
          state: ['unknown_code'],
        }),
      )
    })

    it('THEN should show each error on its field and keep the drawer open with the typed values', async () => {
      openDrawer(INFORMATION)

      await replaceValue('email', 'billing.acme.example')
      await submit()

      expect(
        screen.getByText('This value is not an email address, please enter a valid email.'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('This field is too long. It can contain up to 500 characters.'),
      ).toBeInTheDocument()
      expect(
        screen.getByText('This field is too long. It can contain up to 255 characters.'),
      ).toBeInTheDocument()
      expect(screen.getByText('Select a valid country.')).toBeInTheDocument()
      expect(screen.getByText('This value is not valid')).toBeInTheDocument()
      expect(inputNamed('email')).toHaveValue('billing.acme.example')
      expect(scrollToFirstInputError).toHaveBeenCalledWith(
        BILLING_INFORMATION_FORM_ID,
        expect.objectContaining({
          email: expect.anything(),
          addressLine1: expect.anything(),
          city: expect.anything(),
          state: expect.anything(),
          country: expect.anything(),
        }),
      )
      expect(mockClose).not.toHaveBeenCalled()
      expect(mockOnSaved).not.toHaveBeenCalled()
      expect(mockAddToast).not.toHaveBeenCalled()
    })

    it('WHEN the refused field is edited THEN its error should go away', async () => {
      openDrawer(INFORMATION)

      await replaceValue('email', 'billing.acme.example')
      await submit()

      expect(
        screen.getByText('This value is not an email address, please enter a valid email.'),
      ).toBeInTheDocument()

      await replaceValue('email', 'billing@acme.example')

      expect(
        screen.queryByText('This value is not an email address, please enter a valid email.'),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the save fails for another reason', () => {
    it.each([
      ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
      [
        'a third-party error',
        new SelfServeApiError({
          serviceName: 'billing-accounts',
          status: 422,
          code: 'third_party_error',
          errorDetails: { third_party: 'stripe', thirdparty_error: 'Stripe is unavailable' },
        }),
      ],
      ['a validation error on no drawer field', validationError({ external_id: ['invalid'] })],
    ])(
      'THEN should show an error toast and keep the drawer open with the typed values after %s',
      async (_, error) => {
        mockUpdateBillingInformation.mockRejectedValue(error)
        openDrawer(INFORMATION)

        await replaceValue('city', 'Oakland')
        await submit()

        expect(mockAddToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_62b31e1f6a5b8b1b745ece48',
        })
        expect(inputNamed('city')).toHaveValue('Oakland')
        expect(scrollToFirstInputError).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
        expect(mockOnSaved).not.toHaveBeenCalled()
      },
    )
  })
})
