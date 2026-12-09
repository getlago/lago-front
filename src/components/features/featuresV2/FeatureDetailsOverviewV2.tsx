import { useParams } from 'react-router'

import { FeatureOverviewNav } from './FeatureOverviewNav'
import { FeatureOverviewSectionV2 } from './FeatureOverviewSectionV2'

export const FeatureDetailsOverviewV2 = (): JSX.Element => {
  const { featureId = '' } = useParams()

  return (
    <div className="flex gap-12">
      <FeatureOverviewNav featureId={featureId} />
      <div className="min-w-0 flex-1">
        <FeatureOverviewSectionV2 />
      </div>
    </div>
  )
}
