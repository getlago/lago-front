import { Alert } from '~/components/designSystem/Alert'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withFieldGroup } from '~/hooks/forms/useAppform'

import { EditConnectionWarning } from './EditConnectionWarning'

type IntegrationConnectionHeaderValues = {
  code: string
  name: string
}

type IntegrationConnectionHeaderProps = {
  isEdition?: boolean
  showGlobalError?: boolean
}

const defaultValues: IntegrationConnectionHeaderValues = {
  code: '',
  name: '',
}

const defaultProps: IntegrationConnectionHeaderProps = {
  isEdition: false,
  showGlobalError: false,
}

// Top of the HubSpot, Salesforce and Xero connection dialogs: the edit warning, the global error
// and the name and code fields.
export const IntegrationConnectionHeader = withFieldGroup({
  defaultValues,
  props: defaultProps,
  render: function Render({ group, isEdition, showGlobalError }) {
    const { translate } = useInternationalization()

    return (
      <>
        {isEdition && <EditConnectionWarning />}
        {showGlobalError && (
          <Alert type="danger">{translate('text_1749562792335fy21gc3sxn0')}</Alert>
        )}
        <NameAndCodeGroup
          form={group}
          fields={{ name: 'name', code: 'code' }}
          disableAutoGenerateCode={isEdition}
          nameProps={{
            label: translate('text_6419c64eace749372fc72b0f'),
            placeholder: translate('text_6584550dc4cec7adf861504f'),
          }}
          codeProps={{
            label: translate('text_62876e85e32e0300e1803127'),
            placeholder: translate('text_6584550dc4cec7adf8615053'),
          }}
        />
      </>
    )
  },
})
