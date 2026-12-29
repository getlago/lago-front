import { MemoryRouter, useParams } from 'react-router'

import { Button } from '~/components/designSystem/Button'
import { useDrawer } from '~/components/drawers/useDrawer'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { ContractWalletTransactionDetails } from './ContractWalletTransactionDetails'

export const TRANSACTION_DRAWER_CLOSE_TEST_ID = 'contract-wallet-transaction-drawer-close'

type OpenContractWalletTransactionDrawerArgs = {
  transactionId: string
  onClose?: () => void
}

type UseContractWalletTransactionDrawerReturn = {
  openDrawer: (args: OpenContractWalletTransactionDrawerArgs) => void
}

export const useContractWalletTransactionDrawer = (): UseContractWalletTransactionDrawerReturn => {
  const { translate } = useInternationalization()
  const { organizationSlug } = useParams()
  const drawer = useDrawer()

  const openDrawer = ({
    transactionId,
    onClose,
  }: OpenContractWalletTransactionDrawerArgs): void => {
    const closeDrawer = (): void => {
      drawer.close()
      onClose?.()
    }

    void drawer.open({
      title: translate('text_1741944051511ju78ai43hw9'),
      onClose,
      // Drawers render outside the app router, and `NavigationTab` needs one.
      children: (
        <MemoryRouter useTransitions={false}>
          <ContractWalletTransactionDetails
            key={transactionId}
            transactionId={transactionId}
            organizationSlug={organizationSlug}
            onNotFound={closeDrawer}
          />
        </MemoryRouter>
      ),
      actions: (
        <Button data-test={TRANSACTION_DRAWER_CLOSE_TEST_ID} onClick={closeDrawer}>
          {translate('text_62f50d26c989ab03196884ae')}
        </Button>
      ),
    })
  }

  return { openDrawer }
}
