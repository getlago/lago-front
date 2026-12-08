import { gql, useApolloClient } from '@apollo/client'
import { useRef } from 'react'

import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { startProductionCheckout } from '~/core/utils/productionCheckout'
import {
  CurrentUserInfosFragment,
  OrganizationActivationStatusEnum,
  useCopyToProductionMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'

import {
  CopyToProductionTarget,
  getItemTypeKey,
  getRefusalFromErrors,
  getRefusalKey,
  isTargetNotFound,
  NamedItem,
} from './copyToProductionErrors'

gql`
  mutation copyToProduction($input: CopyToProductionInput!) {
    copyToProduction(input: $input) {
      id
      code
    }
  }
`

export const COPY_TO_PRODUCTION_ACTION_TEST_ID = 'copy-to-production-action'

const TITLE_TRANSLATION_KEY = 'text_1795431906433rcppnbh5k88'
const DESCRIPTION_TRANSLATION_KEY = 'text_1795431906433hmboas9jg4e'
const ACTION_TRANSLATION_KEY = 'text_17957683665190k45li34638'
const SUCCESS_TRANSLATION_KEY = 'text_1795431906433hn8hins2pus'
const SUCCESS_WITH_LINK_TRANSLATION_KEY = 'text_1795768366519ycewco9f1qj'
const ERROR_TRANSLATION_KEY = 'text_17954319064335ads00pkxh8'
const NOT_FOUND_TRANSLATION_KEY = 'text_1795539325659cdyvy8085m1'
const ADD_CARD_TITLE_TRANSLATION_KEY = 'text_1796726646657i6tb35b6g71'
const ADD_CARD_DESCRIPTION_TRANSLATION_KEY = 'text_1796726646657pf7cnbbx0el'
const ADD_CARD_ACTION_TRANSLATION_KEY = 'text_1796726646657zhd9y0xj7sk'
const CHECKOUT_ERROR_TRANSLATION_KEY = 'text_1796739920970vkt4qwsnv8u'
const PRODUCTION_ACTIVATED_TRANSLATION_KEY = 'text_1795423996044mbp29b5w9nn'

const isPendingPaymentMethod = (
  memberships: CurrentUserInfosFragment['memberships'] | undefined,
  organizationId: string | undefined,
): boolean =>
  !!memberships?.some(
    (membership) =>
      membership.organization.id === organizationId &&
      membership.organization.activationStatus ===
        OrganizationActivationStatusEnum.PendingPaymentMethod,
  )

type UseCopyToProduction = () => {
  canCopyToProduction: boolean
  copyToProduction: (target: CopyToProductionTarget) => void
}

export const useCopyToProduction: UseCopyToProduction = () => {
  const { translate } = useInternationalization()
  const { isSandbox, productionPath } = useSandbox()
  const { hasPermissions } = usePermissions()
  const { organization } = useOrganizationInfos()
  const { currentUser, refetchCurrentUserInfos } = useCurrentUser()
  const centralizedDialog = useCentralizedDialog()
  const client = useApolloClient()
  const isPendingRef = useRef(false)

  const [copyToProductionMutation] = useCopyToProductionMutation({
    context: { silentError: true },
  })

  const productionOrganizationId = organization?.productionOrganization?.id
  const isProductionPendingPaymentMethod = isPendingPaymentMethod(
    currentUser?.memberships,
    productionOrganizationId,
  )

  const translateItem = (key: string, item: NamedItem): string =>
    translate(key, { itemType: translate(getItemTypeKey(item.itemType)), code: item.code })

  const showError = (): void => {
    addToast({ severity: 'danger', translateKey: ERROR_TRANSLATION_KEY })
  }

  const showCheckoutError = (): void => {
    addToast({ severity: 'danger', translateKey: CHECKOUT_ERROR_TRANSLATION_KEY })
  }

  const showNotFound = (): void => {
    addToast({ severity: 'info', translateKey: NOT_FOUND_TRANSLATION_KEY })
    void client.refetchQueries({ include: 'active' })
  }

  const showSuccess = (code: string): void => {
    addToast({
      severity: 'success',
      message: productionPath
        ? translate(SUCCESS_WITH_LINK_TRANSLATION_KEY, { code, href: productionPath })
        : translate(SUCCESS_TRANSLATION_KEY, { code }),
    })
  }

  const runCopy = async (target: CopyToProductionTarget): Promise<void> => {
    const { data, errors } = await copyToProductionMutation({
      variables: { input: { itemType: target.itemType, id: target.id } },
    })

    if (isTargetNotFound(target, errors)) return showNotFound()
    if (data?.copyToProduction && !errors?.length) return showSuccess(target.code)

    const refusal = getRefusalFromErrors(errors)

    if (!refusal) return showError()

    const item = refusal.parent ?? { itemType: target.itemType, code: target.code }

    addToast({
      severity: 'info',
      message: translateItem(getRefusalKey(refusal, item.itemType), item),
    })
  }

  const withPendingGuard = async (run: () => Promise<void>): Promise<void> => {
    if (isPendingRef.current) return

    isPendingRef.current = true

    try {
      await run()
    } finally {
      isPendingRef.current = false
    }
  }

  const startCheckout = async (
    organizationId: string,
    sandboxOrganizationId: string,
  ): Promise<void> => {
    const { isRedirecting } = await startProductionCheckout({
      organizationId,
      sandboxOrganizationId,
    })

    if (isRedirecting) return

    const { data } = await refetchCurrentUserInfos()

    if (isPendingPaymentMethod(data.currentUser.memberships, organizationId)) {
      throw new Error('The production organization is still waiting for a card')
    }

    addToast({ severity: 'success', translateKey: PRODUCTION_ACTIVATED_TRANSLATION_KEY })
  }

  const copyToProduction = (target: CopyToProductionTarget): void => {
    if (organization && productionOrganizationId && isProductionPendingPaymentMethod) {
      void centralizedDialog.open({
        title: translate(ADD_CARD_TITLE_TRANSLATION_KEY),
        description: translate(ADD_CARD_DESCRIPTION_TRANSLATION_KEY),
        actionText: translate(ADD_CARD_ACTION_TRANSLATION_KEY),
        cancelOrCloseText: 'cancel',
        closeOnError: false,
        onError: showCheckoutError,
        onAction: () => startCheckout(productionOrganizationId, organization.id),
      })

      return
    }

    void centralizedDialog.open({
      // Codes have no spaces: a long one breaks anywhere instead of overflowing the dialog.
      title: (
        <span className="[overflow-wrap:anywhere]">
          {translate(TITLE_TRANSLATION_KEY, { code: target.code })}
        </span>
      ),
      description: translate(DESCRIPTION_TRANSLATION_KEY),
      actionText: translate(ACTION_TRANSLATION_KEY),
      cancelOrCloseText: 'cancel',
      closeOnError: false,
      onError: showError,
      onAction: () => withPendingGuard(() => runCopy(target)),
    })
  }

  return {
    canCopyToProduction: isSandbox && hasPermissions(['copyToProductionCreate']),
    copyToProduction,
  }
}
