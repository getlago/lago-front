import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'

// A sandbox sets its own login methods but has no Okta or Entra ID connection of its own: it
// accepts the SSO sign-ins of its production, which manages those connections.
export const useCanManageSSOIntegrations = (): boolean => {
  const { hasPermissions } = usePermissions()
  const { isSandbox, isLoading } = useSandbox()

  return hasPermissions(['authenticationMethodsUpdate']) && !isSandbox && !isLoading
}
