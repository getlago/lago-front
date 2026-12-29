import { render, screen } from '@testing-library/react'

import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionStatusEnum,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import {
  ContractWalletTransactionAvatar,
  TRANSACTION_AVATAR_INBOUND_TEST_ID,
  TRANSACTION_AVATAR_OUTBOUND_TEST_ID,
} from '../ContractWalletTransactionAvatar'

describe('ContractWalletTransactionAvatar', () => {
  it.each([
    [
      ContractWalletTransactionDirectionEnum.Inbound,
      TRANSACTION_AVATAR_INBOUND_TEST_ID,
      'plus/medium',
    ],
    [
      ContractWalletTransactionDirectionEnum.Outbound,
      TRANSACTION_AVATAR_OUTBOUND_TEST_ID,
      'minus/medium',
    ],
  ])('GIVEN a settled %s transaction THEN should show its icon only', (direction, testId, icon) => {
    render(
      <ContractWalletTransactionAvatar
        direction={direction}
        status={ContractWalletTransactionStatusEnum.Settled}
      />,
      { wrapper: AllTheProviders },
    )

    expect(screen.getByTestId(testId).querySelectorAll('svg')).toHaveLength(1)
    expect(screen.getByTestId(icon)).toBeInTheDocument()
  })

  it.each([
    [ContractWalletTransactionStatusEnum.Pending, 'sync/xsmall'],
    [ContractWalletTransactionStatusEnum.Failed, 'stop/xsmall'],
  ])('GIVEN a %s transaction THEN should add its badge', (status, badgeIcon) => {
    render(
      <ContractWalletTransactionAvatar
        direction={ContractWalletTransactionDirectionEnum.Inbound}
        status={status}
      />,
      { wrapper: AllTheProviders },
    )

    expect(screen.getByTestId(badgeIcon)).toBeInTheDocument()
  })
})
