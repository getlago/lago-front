import { Alert } from '~/components/designSystem/Alert'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const EDIT_CONNECTION_WARNING_KEY = 'text_1796323200000x7k2m9p4q1'

export const EditConnectionWarning = () => {
  const { translate } = useInternationalization()

  return <Alert type="warning">{translate(EDIT_CONNECTION_WARNING_KEY)}</Alert>
}
