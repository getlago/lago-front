import { gql } from '@apollo/client'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { useWalletDrawer } from '~/components/catalogWallets/drawer/useWalletDrawer'
import { useTopUpContractWalletDrawer } from '~/components/catalogWallets/topUp/useTopUpContractWalletDrawer'
import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { usePageSearchParam } from '~/components/designSystem/Pagination/usePageSearchParam'
import { buildSearchAwareTablePlaceholder } from '~/components/designSystem/Table/buildSearchAwareTablePlaceholder'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { SearchInput } from '~/components/SearchInput'
import { addToast } from '~/core/apolloClient'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { copyToClipboard } from '~/core/utils/copyToClipboard'
import {
  ContractWalletForWalletDrawerFragmentDoc,
  ContractWalletForWalletsSectionFragment,
  CurrencyEnum,
  useGetContractWalletsForWalletsSectionLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  fragment ContractWalletForWalletsSection on ContractWallet {
    id
    name
    code
    priority
    currency
    balanceCents
    ongoingBalanceCents
    topUpMinAmountCents
    topUpMaxAmountCents
    ...ContractWalletForWalletDrawer
  }

  query getContractWalletsForWalletsSection(
    $contractId: ID!
    $page: Int
    $limit: Int
    $searchTerm: String
  ) {
    contractWallets(contractId: $contractId, page: $page, limit: $limit, searchTerm: $searchTerm) {
      collection {
        ...ContractWalletForWalletsSection
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  ${ContractWalletForWalletDrawerFragmentDoc}
`

export const CONTRACT_WALLETS_SECTION_TEST_ID = 'contract-wallets-section'
export const CONTRACT_WALLETS_SEARCH_INPUT_TEST_ID = 'contract-wallets-search-input'
export const CONTRACT_WALLETS_ADD_WALLET_TEST_ID = 'contract-wallets-add-wallet'
export const CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID = 'contract-wallets-copy-code-action'
export const CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID = 'contract-wallets-top-up-action'
export const CONTRACT_WALLETS_EDIT_ACTION_TEST_ID = 'contract-wallets-edit-action'

type ContractWalletsSectionProps = {
  contractId: string
  currency: CurrencyEnum | undefined
  isReadOnly: boolean
  isTopUpOpen: boolean
}

export const ContractWalletsSection = ({
  contractId,
  currency,
  isReadOnly,
  isTopUpOpen,
}: ContractWalletsSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { openDrawer } = useWalletDrawer()
  const { openDrawer: openTopUpDrawer } = useTopUpContractWalletDrawer()
  const { page, goToPage } = usePageSearchParam()
  const canUpdateWallets = hasPermissions(['contractsUpdate'])

  const [getContractWallets, { data, loading, error, variables }] =
    useGetContractWalletsForWalletsSectionLazyQuery({
      variables: { contractId, page, limit: DEFAULT_PAGE_SIZE },
      notifyOnNetworkStatusChange: true,
      fetchPolicy: 'network-only',
      nextFetchPolicy: 'network-only',
    })
  const { debouncedSearch, isLoading } = useDebouncedSearch(getContractWallets, loading)

  const searchInputOnChange = (value: string): void => {
    goToPage(1)
    debouncedSearch?.(value)
  }

  const placeholder = buildSearchAwareTablePlaceholder({
    translate,
    hasSearchTerm: !!variables?.searchTerm,
    noResultTitleKey: 'text_1797960279434a090m9wml60',
    emptyTitleKey: 'text_1798451693522t2m6hj4y9u3',
    emptySubtitleKey: 'text_1798451693522jsc3atlniy1',
  })

  const formatBalance = (cents: string | number, walletCurrency: CurrencyEnum): string =>
    intlFormatNumber(deserializeAmount(cents, walletCurrency), { currency: walletCurrency })

  const columns: TableColumn<ContractWalletForWalletsSectionFragment>[] = [
    {
      key: 'name',
      maxSpace: true,
      minWidth: 200,
      title: translate('text_1772536695408sddzumtfq2t'),
      content: ({ name, code }) => (
        <div className="flex flex-col">
          <Typography variant="bodyHl" color="grey700" noWrap>
            {name || code}
          </Typography>
          <Typography variant="caption" color="grey600" noWrap>
            {code}
          </Typography>
        </div>
      ),
    },
    {
      key: 'balanceCents',
      textAlign: 'right',
      minWidth: 160,
      title: translate('text_65ae73ebe3a66bec2b91d747'),
      content: ({ balanceCents, ongoingBalanceCents, currency: walletCurrency }) => (
        <div className="flex flex-col items-end">
          <Typography variant="bodyHl" color="grey700" noWrap>
            {formatBalance(balanceCents, walletCurrency)}
          </Typography>
          <Typography variant="caption" color="grey600" noWrap>
            {translate('text_1798451693522stt6nmvpbw9', {
              amount: formatBalance(ongoingBalanceCents, walletCurrency),
            })}
          </Typography>
        </div>
      ),
    },
    {
      key: 'priority',
      textAlign: 'right',
      title: translate('text_1755695821678c8hkgkxkh73'),
      content: ({ priority }) => (
        <Typography variant="body" color="grey600">
          {priority}
        </Typography>
      ),
    },
  ]

  const getRowActions = (
    wallet: ContractWalletForWalletsSectionFragment,
  ): Array<ActionItem<ContractWalletForWalletsSectionFragment> | null> => [
    {
      title: translate('text_1798451693522kkiwe9we4u0'),
      startIcon: 'duplicate',
      dataTest: CONTRACT_WALLETS_COPY_CODE_ACTION_TEST_ID,
      onAction: () => {
        copyToClipboard(wallet.code)
        addToast({ severity: 'info', translateKey: 'text_179845169352276s7ln1uiz2' })
      },
    },
    canUpdateWallets && isTopUpOpen
      ? {
          title: translate('text_1741253143637fb7iatyka9w'),
          startIcon: 'plus',
          dataTest: CONTRACT_WALLETS_TOP_UP_ACTION_TEST_ID,
          onAction: () =>
            openTopUpDrawer({
              walletId: wallet.id,
              currency: wallet.currency,
              topUpMinAmountCents: wallet.topUpMinAmountCents,
              topUpMaxAmountCents: wallet.topUpMaxAmountCents,
            }),
        }
      : null,
    canUpdateWallets && !isReadOnly
      ? {
          title: translate('text_62e161ceb87c201025388aa2'),
          startIcon: 'pen',
          dataTest: CONTRACT_WALLETS_EDIT_ACTION_TEST_ID,
          onAction: () =>
            openDrawer({ owner: 'contract', contractId, currency: wallet.currency, wallet }),
        }
      : null,
  ]

  return (
    <section className="flex flex-col gap-6" data-test={CONTRACT_WALLETS_SECTION_TEST_ID}>
      <SectionHeader
        title={translate('text_62d175066d2dbf1d50bc937c')}
        description={translate('text_1797929926972ffs36rlgmjf')}
        contentClassName="gap-2"
        action={{
          label: translate('text_62d175066d2dbf1d50bc9382'),
          dataTest: CONTRACT_WALLETS_ADD_WALLET_TEST_ID,
          hidden: !canUpdateWallets || isReadOnly,
          disabled: !currency,
          onClick: () => {
            if (currency) openDrawer({ owner: 'contract', contractId, currency })
          },
        }}
      />

      <SearchInput
        onChange={searchInputOnChange}
        placeholder={translate('text_1797960279433mexy1jr0ihr')}
        data-test={CONTRACT_WALLETS_SEARCH_INPUT_TEST_ID}
      />

      <PaginatedContent
        metadata={data?.contractWallets?.metadata}
        loading={isLoading}
        onPageChange={goToPage}
      >
        <Table
          name="contract-wallets"
          data={data?.contractWallets?.collection ?? []}
          isLoading={isLoading}
          hasError={!!error}
          placeholder={placeholder}
          containerSize={0}
          containerClassName="h-auto shrink-0 -mb-px border-t border-grey-300"
          rowSize={72}
          onRowActionLink={({ id: walletId }) =>
            WALLET_DETAILS_CONFIG.contract.buildWalletPath({ parentId: contractId, walletId })
          }
          columns={columns}
          actionColumnTooltip={() => translate('text_6256de3bba111e00b3bfa51b')}
          actionColumn={getRowActions}
        />
      </PaginatedContent>
    </section>
  )
}
