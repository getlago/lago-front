import { Avatar, AvatarBadge } from '~/components/designSystem/Avatar'
import { Icon } from '~/components/designSystem/Icon'
import {
  ContractWalletTransaction,
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionStatusEnum,
} from '~/generated/graphql'

export const TRANSACTION_AVATAR_INBOUND_TEST_ID = 'contract-wallet-transaction-avatar-inbound'
export const TRANSACTION_AVATAR_OUTBOUND_TEST_ID = 'contract-wallet-transaction-avatar-outbound'

type ContractWalletTransactionAvatarProps = Pick<ContractWalletTransaction, 'direction' | 'status'>

export const ContractWalletTransactionAvatar = ({
  direction,
  status,
}: ContractWalletTransactionAvatarProps): JSX.Element => {
  const isInbound = direction === ContractWalletTransactionDirectionEnum.Inbound
  const isSettled = status === ContractWalletTransactionStatusEnum.Settled

  return (
    <div
      className="w-fit shrink-0"
      data-test={
        isInbound ? TRANSACTION_AVATAR_INBOUND_TEST_ID : TRANSACTION_AVATAR_OUTBOUND_TEST_ID
      }
    >
      <Avatar size="big" variant="connector">
        <Icon name={isInbound ? 'plus' : 'minus'} color={isSettled ? 'dark' : 'input'} />
        {status === ContractWalletTransactionStatusEnum.Pending && (
          <AvatarBadge icon="sync" color="dark" />
        )}
        {status === ContractWalletTransactionStatusEnum.Failed && (
          <AvatarBadge icon="stop" color="warning" />
        )}
      </Avatar>
    </div>
  )
}
