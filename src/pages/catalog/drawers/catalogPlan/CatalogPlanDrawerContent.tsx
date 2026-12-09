import { useMemo } from 'react'

import { Typography } from '~/components/designSystem/Typography'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { CreateMoreResetSignal } from '~/components/drawers/createMore/useCreateMore'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import OptionalDescriptionField from '~/components/form/OptionalDescriptionField/OptionalDescriptionField'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import { CurrencyEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import {
  CATALOG_PLAN_DRAWER_REMOVE_DESCRIPTION_TEST_ID,
  CATALOG_PLAN_DRAWER_SHOW_DESCRIPTION_TEST_ID,
  CATALOG_PLAN_DRAWER_TITLE_CREATE_KEY,
  CATALOG_PLAN_DRAWER_TITLE_EDIT_KEY,
  CATALOG_PLAN_FORM_DEFAULTS,
} from './constants'

type CatalogPlanDrawerSectionsExtraProps = {
  isEdit: boolean
  disableCodeInput: boolean
  disableCurrencyInput: boolean
}

const catalogPlanDrawerSectionsDefaultProps: CatalogPlanDrawerSectionsExtraProps = {
  isEdit: false,
  disableCodeInput: false,
  disableCurrencyInput: false,
}

const CatalogPlanDrawerFormSections = withForm({
  defaultValues: CATALOG_PLAN_FORM_DEFAULTS,
  props: catalogPlanDrawerSectionsDefaultProps,
  render: function CatalogPlanDrawerFormSectionsRender({
    form,
    isEdit,
    disableCodeInput,
    disableCurrencyInput,
  }) {
    const { translate } = useInternationalization()

    const currencyComboboxData = useMemo(
      () => Object.values(CurrencyEnum).map((currency) => ({ value: currency, label: currency })),
      [],
    )

    return (
      <>
        <div className="flex flex-col gap-2">
          <Typography variant="headline" color="grey700">
            {translate(
              isEdit ? CATALOG_PLAN_DRAWER_TITLE_EDIT_KEY : CATALOG_PLAN_DRAWER_TITLE_CREATE_KEY,
            )}
          </Typography>
          <Typography variant="body" color="grey600">
            {translate('text_17890300495297g290y7et77')}
          </Typography>
        </div>

        <CenteredPage.SubsectionWrapper>
          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_1789030049529u3ir4amu9hm')}
              description={translate('text_1789030049529625oe5wbt34')}
            />

            <NameAndCodeGroup
              form={form}
              fields={{ name: 'name', code: 'code' }}
              disableCodeInput={disableCodeInput}
              disableAutoGenerateCode={isEdit}
              nameProps={{
                autoFocus: true,
                placeholder: translate('text_17890300495297ou6ajze8ia'),
              }}
              codeProps={{
                placeholder: translate('text_17890300495294bo4562celz'),
              }}
            />

            <OptionalDescriptionField
              form={form}
              fields={{ description: 'description' }}
              label={translate('text_6388b923e514213fed58331c')}
              removeDataTest={CATALOG_PLAN_DRAWER_REMOVE_DESCRIPTION_TEST_ID}
              showDataTest={CATALOG_PLAN_DRAWER_SHOW_DESCRIPTION_TEST_ID}
            />

            <form.AppField name="currency">
              {(field) => (
                <field.ComboBoxField
                  disableClearable
                  label={translate('text_1789030049529w52cf8ux80o')}
                  data={currencyComboboxData}
                  disabled={disableCurrencyInput}
                />
              )}
            </form.AppField>
          </CenteredPage.PageSection>

          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_17423672025282dl7iozy1ru')}
              description={translate('text_1783627031283g55tf6jjlg1')}
            />

            <form.AppField name="invoiceDisplayName">
              {(field) => (
                <field.TextInputField
                  label={translate('text_65a6b4e2cb38d9b70ec53d39')}
                  placeholder={translate('text_65a6b4e2cb38d9b70ec53d41')}
                  description={translate('text_1771963033467yduu33x3qw9')}
                />
              )}
            </form.AppField>
          </CenteredPage.PageSection>
        </CenteredPage.SubsectionWrapper>
      </>
    )
  },
})

type CatalogPlanDrawerContentExtraProps = CatalogPlanDrawerSectionsExtraProps & {
  resetSignal?: CreateMoreResetSignal
}

const catalogPlanDrawerContentDefaultProps: CatalogPlanDrawerContentExtraProps = {
  ...catalogPlanDrawerSectionsDefaultProps,
  resetSignal: undefined,
}

// `children` is captured once at open(), so reactive state (the remount below)
// has to live in this body, not the hook that opens the drawer.
export const CatalogPlanDrawerContent = withForm({
  defaultValues: CATALOG_PLAN_FORM_DEFAULTS,
  props: catalogPlanDrawerContentDefaultProps,
  render: function CatalogPlanDrawerContentRender({
    form,
    isEdit,
    disableCodeInput,
    disableCurrencyInput,
    resetSignal,
  }) {
    return (
      <CreateMoreResetBoundary resetSignal={resetSignal}>
        <CatalogPlanDrawerFormSections
          form={form}
          isEdit={isEdit}
          disableCodeInput={disableCodeInput}
          disableCurrencyInput={disableCurrencyInput}
        />
      </CreateMoreResetBoundary>
    )
  },
})
