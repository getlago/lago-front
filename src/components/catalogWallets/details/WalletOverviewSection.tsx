import { gql } from '@apollo/client'

import {
  deriveWalletScopeOptions,
  getWalletScopeChipLabels,
} from '~/components/catalogWallets/walletScope'
import { Chip } from '~/components/designSystem/Chip'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import {
  ContractWalletForDetailsOverviewFragment,
  CurrencyEnum,
  PlanWalletForDetailsOverviewFragment,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { WalletScopeAppliedRateCards } from './types'

gql`
  fragment PlanWalletForDetailsOverview on PlanWallet {
    id
    name
    code
    priority
    currency
    taxApplication
    topUpMinAmountCents
    topUpMaxAmountCents
    taxes {
      id
      name
      rate
    }
    scope {
      type
      feeTypes
      productCode
      productFilterCodes
      withProductFilters
    }
  }

  fragment ContractWalletForDetailsOverview on ContractWallet {
    id
    name
    code
    priority
    currency
    taxApplication
    topUpMinAmountCents
    topUpMaxAmountCents
    taxes {
      id
      name
      rate
    }
    scope {
      type
      feeTypes
      productCode
      productFilterCodes
      withProductFilters
    }
  }
`

export const WALLET_OVERVIEW_SECTION_TEST_ID = 'wallet-overview-section'
export const WALLET_OVERVIEW_EDIT_TEST_ID = 'wallet-overview-edit'
export const WALLET_OVERVIEW_TAX_CHIP_TEST_ID = 'wallet-overview-tax-chip'
export const WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID = 'wallet-overview-scope-chip'

const TAX_APPLICATION_TRANSLATION_KEYS: Record<WalletTaxApplicationEnum, string> = {
  [WalletTaxApplicationEnum.TaxOnPurchase]: 'text_1797929926973gzwet5o3czo',
  [WalletTaxApplicationEnum.TaxOnConsumption]: 'text_1797929926973esrn6cofusu',
}

type WalletOverviewSectionProps = {
  wallet: PlanWalletForDetailsOverviewFragment | ContractWalletForDetailsOverviewFragment
  appliedRateCards: WalletScopeAppliedRateCards
  onEdit?: () => void
}

const formatAmount = (amountCents: string | null | undefined, currency: CurrencyEnum): string => {
  if (amountCents === null || amountCents === undefined) return '-'

  return intlFormatNumber(deserializeAmount(amountCents, currency), { currency })
}

export const WalletOverviewSection = ({
  wallet,
  appliedRateCards,
  onEdit,
}: WalletOverviewSectionProps): JSX.Element => {
  const { translate } = useInternationalization()

  const scopeChipLabels = getWalletScopeChipLabels(
    wallet.scope,
    deriveWalletScopeOptions(appliedRateCards),
    translate,
  )

  return (
    <section className="flex flex-col gap-6" data-test={WALLET_OVERVIEW_SECTION_TEST_ID}>
      <SectionHeader
        title={translate('text_628cf761cbe6820138b8f2e4')}
        description={translate('text_1797929926972ffs36rlgmjf')}
        contentClassName="gap-2"
        action={{
          label: translate('text_62e161ceb87c201025388aa2'),
          dataTest: WALLET_OVERVIEW_EDIT_TEST_ID,
          hidden: !onEdit,
          onClick: () => onEdit?.(),
        }}
      />

      <div className="flex flex-col gap-4">
        <DetailsPage.InfoGrid
          grid={[
            { label: translate('text_1772536695408sddzumtfq2t'), value: wallet.name || '-' },
            {
              label: translate('text_1772536695408yflknt6y6q4'),
              value: (
                <TypographyWithCopy compact variant="body" color="grey700">
                  {wallet.code}
                </TypographyWithCopy>
              ),
            },
          ]}
        />
        <DetailsPage.InfoGrid
          grid={[{ label: translate('text_1772536695408m4r9zfc2tcw'), value: wallet.priority }]}
        />
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_17980240029555i6lons5n71'),
              value: formatAmount(wallet.topUpMinAmountCents, wallet.currency),
            },
            {
              label: translate('text_1798024002955kgk6j91kylr'),
              value: formatAmount(wallet.topUpMaxAmountCents, wallet.currency),
            },
          ]}
        />
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_1797929926973hyd07fphgti'),
              value: translate(TAX_APPLICATION_TRANSLATION_KEYS[wallet.taxApplication]),
            },
          ]}
        />

        {wallet.taxes.length > 0 && (
          <div className="flex flex-col">
            <Typography variant="caption">{translate('text_17980240029558wd2birl812')}</Typography>
            <div className="flex flex-wrap gap-3">
              {wallet.taxes.map(({ id, name, rate }) => (
                <Chip
                  key={id}
                  label={`${name} (${rate}%)`}
                  color="grey700"
                  data-test={WALLET_OVERVIEW_TAX_CHIP_TEST_ID}
                />
              ))}
            </div>
          </div>
        )}

        {scopeChipLabels.length > 0 && (
          <div className="flex flex-col">
            <Typography variant="caption">{translate('text_1797929926973dvnf862yrl3')}</Typography>
            <div className="flex flex-wrap gap-3">
              {scopeChipLabels.map((label) => (
                <Chip
                  key={label}
                  label={label}
                  color="grey700"
                  data-test={WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
