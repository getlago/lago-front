import { gql } from '@apollo/client'

import { Icon } from '~/components/designSystem/Icon'
import { LOGIN_OKTA } from '~/core/router'
import { LagoApiError, useOktaLoginUserMutation } from '~/generated/graphql'

import { SSO_LOGIN_SILENT_ERROR_CODES, useSSOAuthCallback } from './useSSOAuthCallback'

gql`
  mutation oktaLoginUser($input: OktaLoginInput!) {
    oktaLogin(input: $input) {
      token
    }
  }
`

const OktaAuthCallback = () => {
  const [oktaLoginUser] = useOktaLoginUserMutation({
    context: { silentErrorCodes: SSO_LOGIN_SILENT_ERROR_CODES },
    fetchPolicy: 'network-only',
  })

  useSSOAuthCallback({
    login: (input) => oktaLoginUser({ variables: { input } }),
    getToken: (data) => data?.oktaLogin?.token,
    providerLoginRoute: LOGIN_OKTA,
    userinfoErrorKey: 'OktaUserinfoError',
    userinfoRedirectCode: LagoApiError.OktaUserinfoError,
    notAuthorizedRedirectCode: LagoApiError.OktaLoginMethodNotAuthorized,
    codeParam: 'oktaCode',
    stateParam: 'oktaState',
  })

  return (
    <div className="m-auto flex h-40 w-full items-center justify-center">
      <Icon name="processing" color="info" size="large" animation="spin" />
    </div>
  )
}

export default OktaAuthCallback
