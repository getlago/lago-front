import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import {
  MAX_DESCRIPTION_LENGTH_DISPLAY_LIMIT,
  ShowMoreText,
} from '~/components/designSystem/ShowMoreText'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { PageSectionTitle } from '~/components/layouts/Section'
import {
  FeatureForFeatureDrawerFragmentDoc,
  LagoApiError,
  useGetFeatureForOverviewV2Query,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

import { useFeatureDrawer } from './useFeatureDrawer'

export const FEATURE_OVERVIEW_V2_EDIT_TEST_ID = 'feature-overview-v2-edit'

gql`
  query getFeatureForOverviewV2($id: ID!) {
    feature(id: $id) {
      id
      ...FeatureForFeatureDrawer
    }
  }

  ${FeatureForFeatureDrawerFragmentDoc}
`

export const FeatureOverviewSectionV2 = (): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { openDrawer: openEditFeatureDrawer } = useFeatureDrawer()
  const { featureId = '' } = useParams()

  const { data, loading } = useGetFeatureForOverviewV2Query({
    variables: { id: featureId },
    skip: !featureId,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })
  const feature = data?.feature

  if (!feature && loading) {
    return <DetailsPage.Skeleton />
  }

  return (
    <section>
      <PageSectionTitle
        title={translate('text_628cf761cbe6820138b8f2e4')}
        subtitle={translate('text_1796409226840it07h9ph19h')}
        action={
          hasPermissions(['featuresUpdate'])
            ? {
                title: translate('text_1756217474408noiuzsd087w'),
                dataTest: FEATURE_OVERVIEW_V2_EDIT_TEST_ID,
                onClick: () => feature && openEditFeatureDrawer({ feature }),
              }
            : undefined
        }
      />

      <div className="flex flex-col gap-4">
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_1752692673070tqhrx2dhw5m'),
              value: feature?.name || '-',
            },
            {
              label: translate('text_1752692673070dtc2aidgcmh'),
              value: feature?.code ? (
                <TypographyWithCopy variant="body" color="grey700">
                  {feature.code}
                </TypographyWithCopy>
              ) : (
                '-'
              ),
            },
          ]}
        />

        {!!feature?.description && (
          <DetailsPage.InfoGridItem
            className="col-span-2"
            label={translate('text_6388b923e514213fed58331c')}
            value={
              <ShowMoreText
                variant="body"
                color="grey700"
                text={feature.description}
                limit={MAX_DESCRIPTION_LENGTH_DISPLAY_LIMIT}
              />
            }
          />
        )}
      </div>
    </section>
  )
}
