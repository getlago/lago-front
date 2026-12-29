import { act, fireEvent, screen, within } from '@testing-library/react'
import { ComponentProps } from 'react'

import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import { SCOPE_ROW_ERROR_TEST_ID } from '~/components/scope/ScopeRow'
import { TAXES_SELECTOR_SECTION_TEST_ID } from '~/components/taxes/TaxesSelectorSection'
import { CurrencyEnum } from '~/generated/graphql'
import { useAppForm } from '~/hooks/forms/useAppform'
import { render } from '~/test-utils'

import { WALLET_SCOPE_ADD_TEST_ID } from '../../WalletScopeFields'
import { ScopeRowErrors, WALLET_FORM_DEFAULTS, WalletFormValues } from '../validationSchema'
import {
  WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID,
  WALLET_DRAWER_CODE_TEST_ID,
  WALLET_DRAWER_REMOVE_TOP_UP_LIMITS_TEST_ID,
  WALLET_DRAWER_SCOPE_SKELETON_TEST_ID,
  WALLET_DRAWER_TAX_APPLICATION_TEST_ID,
  WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID,
  WalletDrawerContent,
} from '../WalletDrawerContent'

type ContentProps = Omit<ComponentProps<typeof WalletDrawerContent>, 'form'>

const DEFAULT_PROPS: ContentProps = {
  isEdition: false,
  currency: CurrencyEnum.Usd,
  isCodeLocked: false,
  isTaxApplicationLocked: false,
  isDataReady: true,
  scopeOptions: { products: [], filtersByProduct: {} },
  scopeRowErrors: null,
}

type HostProps = Partial<ContentProps> & {
  initialValues?: WalletFormValues
  buildScopeRowErrors?: (scope: ScopeEntryFormValues[]) => ScopeRowErrors
}

const Host = ({
  initialValues = WALLET_FORM_DEFAULTS,
  buildScopeRowErrors,
  ...props
}: HostProps): JSX.Element => {
  const form = useAppForm({ defaultValues: initialValues })
  const scopeRowErrors = buildScopeRowErrors?.(form.state.values.scope) ?? null

  return (
    <WalletDrawerContent
      form={form}
      {...DEFAULT_PROPS}
      scopeRowErrors={scopeRowErrors}
      {...props}
    />
  )
}

const renderContent = async (props: HostProps = {}): Promise<void> => {
  await act(async () => {
    render(<Host {...props} />)
  })
}

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element)
  })
}

describe('WalletDrawerContent', () => {
  describe('GIVEN the top-up limits are collapsed', () => {
    describe('WHEN the add button is clicked', () => {
      it('THEN should reveal the limits and hide them again on trash', async () => {
        await renderContent()

        expect(screen.queryByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).not.toBeInTheDocument()

        await click(screen.getByTestId(WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID))

        expect(screen.getByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).toBeInTheDocument()
        expect(
          screen.queryByTestId(WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID),
        ).not.toBeInTheDocument()

        await click(screen.getByTestId(WALLET_DRAWER_REMOVE_TOP_UP_LIMITS_TEST_ID))

        expect(screen.queryByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the values hold a minimum top-up', () => {
    it('THEN should render the limits expanded', async () => {
      await renderContent({
        isEdition: true,
        initialValues: { ...WALLET_FORM_DEFAULTS, hasTopUpLimits: true, topUpMinAmount: '10' },
      })

      expect(screen.getByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).toBeInTheDocument()
      expect(screen.getByDisplayValue('10')).toBeInTheDocument()
    })
  })

  describe('GIVEN the tax application is on purchase', () => {
    describe('WHEN on consumption is picked', () => {
      it('THEN should hide the taxes selector', async () => {
        await renderContent()

        expect(screen.getByTestId(TAXES_SELECTOR_SECTION_TEST_ID)).toBeInTheDocument()

        const radios = within(
          screen.getByTestId(WALLET_DRAWER_TAX_APPLICATION_TEST_ID),
        ).getAllByRole('radio')

        await click(radios[1])

        expect(screen.queryByTestId(TAXES_SELECTOR_SECTION_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the tax application lock', () => {
    const getTaxApplicationRadios = (): HTMLInputElement[] =>
      within(screen.getByTestId(WALLET_DRAWER_TAX_APPLICATION_TEST_ID)).getAllByRole(
        'radio',
      ) as HTMLInputElement[]

    describe('WHEN the tax application is locked', () => {
      it('THEN should disable every tax application radio', async () => {
        await renderContent({ isEdition: true, isTaxApplicationLocked: true })

        const radios = getTaxApplicationRadios()

        expect(radios).toHaveLength(2)
        radios.forEach((radio) => expect(radio).toBeDisabled())
      })
    })

    describe('WHEN the tax application is not locked', () => {
      it('THEN should keep every tax application radio enabled', async () => {
        await renderContent({ isEdition: true, isTaxApplicationLocked: false })

        const radios = getTaxApplicationRadios()

        expect(radios).toHaveLength(2)
        radios.forEach((radio) => expect(radio).toBeEnabled())
      })
    })
  })

  describe('GIVEN the edit mode', () => {
    const getCodeInput = (): HTMLElement =>
      within(screen.getByTestId(WALLET_DRAWER_CODE_TEST_ID)).getByRole('textbox')

    describe('WHEN the code is locked', () => {
      it('THEN should disable the code input', async () => {
        await renderContent({ isEdition: true, isCodeLocked: true })

        expect(getCodeInput()).toBeDisabled()
      })
    })

    describe('WHEN the code is not locked', () => {
      it('THEN should keep the code input enabled', async () => {
        await renderContent({ isEdition: true, isCodeLocked: false })

        expect(getCodeInput()).toBeEnabled()
      })
    })
  })

  describe('GIVEN the scope options readiness', () => {
    it.each([
      [false, WALLET_DRAWER_SCOPE_SKELETON_TEST_ID, WALLET_SCOPE_ADD_TEST_ID],
      [true, WALLET_SCOPE_ADD_TEST_ID, WALLET_DRAWER_SCOPE_SKELETON_TEST_ID],
    ])(
      'THEN should render the right scope block when isDataReady is %s',
      async (isDataReady, shownTestId, hiddenTestId) => {
        await renderContent({ isDataReady })

        expect(screen.getByTestId(shownTestId)).toBeInTheDocument()
        expect(screen.queryByTestId(hiddenTestId)).not.toBeInTheDocument()
      },
    )
  })

  describe('GIVEN the backend flagged a scope row', () => {
    const SCOPED_VALUES: WalletFormValues = {
      ...WALLET_FORM_DEFAULTS,
      scope: [{ ...EMPTY_SCOPE_ENTRY }, { ...EMPTY_SCOPE_ENTRY }],
    }

    describe('WHEN the errors were taken on the current scope', () => {
      it('THEN should show the error on the flagged row only', async () => {
        await renderContent({
          initialValues: SCOPED_VALUES,
          buildScopeRowErrors: (scope) => ({ scope, rows: [0] }),
        })

        expect(screen.getAllByTestId(SCOPE_ROW_ERROR_TEST_ID)).toHaveLength(1)
      })
    })

    describe('WHEN the errors were taken on another scope with equal contents', () => {
      it('THEN should not show any row error', async () => {
        await renderContent({
          initialValues: SCOPED_VALUES,
          buildScopeRowErrors: (scope) => ({
            scope: scope.map((entry) => ({ ...entry })),
            rows: [0],
          }),
        })

        expect(screen.queryByTestId(SCOPE_ROW_ERROR_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })
})
