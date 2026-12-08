import { ComboBox } from '~/components/form'
import { envGlobalVar } from '~/core/apolloClient'
import { useInternationalization } from '~/hooks/core/useInternationalization'

const toOrigin = (url: string): string | undefined => {
  try {
    const { protocol, origin } = new URL(url)

    return protocol === 'http:' || protocol === 'https:' ? origin : undefined
  } catch {
    return undefined
  }
}

type DataRegionSelectProps = {
  route: string
  helperText?: string
  dataTest: string
}

// Renders nothing unless both region front URLs are valid.
export const DataRegionSelect = ({
  route,
  helperText,
  dataTest,
}: DataRegionSelectProps): JSX.Element | null => {
  const { translate } = useInternationalization()
  const { usFrontUrl, euFrontUrl } = envGlobalVar()

  const usOrigin = toOrigin(usFrontUrl)
  const euOrigin = toOrigin(euFrontUrl)

  if (!usOrigin || !euOrigin) return null

  const currentRegion = euOrigin === window.location.origin ? 'eu' : 'us'

  const onRegionChange = (region: string): void => {
    if (region === currentRegion) return

    window.location.assign(`${region === 'eu' ? euOrigin : usOrigin}${route}`)
  }

  return (
    <ComboBox
      name="dataRegion"
      label={translate('text_1793895787929v97fwznv57v')}
      helperText={helperText}
      data={[
        { value: 'us', label: translate('text_1793895787929iv5tx54sh92') },
        { value: 'eu', label: translate('text_1793895787929a6fnl607ebf') },
      ]}
      value={currentRegion}
      onChange={onRegionChange}
      disableClearable
      data-test={dataTest}
    />
  )
}
