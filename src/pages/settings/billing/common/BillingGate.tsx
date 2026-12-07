import { PropsWithChildren, useEffect } from 'react'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { Spinner } from '~/components/designSystem/Spinner'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { FORBIDDEN_ROUTE, HOME_ROUTE, useNavigate } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useBillingPageGate } from '~/hooks/useBillingPageGate'
import ErrorImage from '~/public/images/maneki/error.svg'

export const BILLING_GATE_LOADING_TEST_ID = 'billing-gate-loading'
export const BILLING_GATE_UNAVAILABLE_TEST_ID = 'billing-gate-unavailable'

export const BillingGate = ({ children }: PropsWithChildren): JSX.Element | null => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const gate = useBillingPageGate()

  const refusal = gate.status === 'refused' ? gate.reason : undefined

  useEffect(() => {
    if (refusal === 'role') navigate(FORBIDDEN_ROUTE, { replace: true })
    if (refusal === 'organization') navigate(HOME_ROUTE, { replace: true })
  }, [refusal, navigate])

  if (gate.status === 'refused') return null
  if (gate.status === 'allowed') return <>{children}</>

  const renderPending = (): JSX.Element => {
    if (gate.status === 'loading') return <Spinner data-test={BILLING_GATE_LOADING_TEST_ID} />

    return (
      <div data-test={BILLING_GATE_UNAVAILABLE_TEST_ID}>
        <GenericPlaceholder
          title={translate('text_629728388c4d2300e2d380d5')}
          subtitle={translate('text_1796402696638t30e1cro8zv')}
          buttonTitle={translate('text_63e27c56dfe64b846474efa3')}
          buttonVariant="primary"
          buttonAction={gate.retry}
          image={<ErrorImage width="136" height="104" />}
        />
      </div>
    )
  }

  return (
    <>
      <MainHeader.Configure entity={{ viewName: translate('text_1796402696638wkonk7z06r7') }} />

      {renderPending()}
    </>
  )
}
