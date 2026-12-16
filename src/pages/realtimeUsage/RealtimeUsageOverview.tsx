import { Typography } from '~/components/designSystem/Typography'
import { getRealtimeUsageAvailableFilters } from '~/components/Filters'
import { PageBannerHeaderWithBurgerMenu } from '~/components/layouts/CenteredPage'
import { FullscreenPage } from '~/components/layouts/FullscreenPage'
import { RealtimeUsageFetchingContext } from '~/components/realtimeUsage/RealtimeUsageFetchingContext'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppDocumentTitle } from '~/hooks/useAppDocumentTitle'
import { RealtimeUsageFilters } from '~/pages/realtimeUsage/common/RealtimeUsageFilters'
import { useRealtimeUsageFilters } from '~/pages/realtimeUsage/common/useRealtimeUsageFilters'
import { RealtimeUsageBillableMetricsSection } from '~/pages/realtimeUsage/overview/RealtimeUsageBillableMetricsSection'
import { RealtimeUsageEventsSection } from '~/pages/realtimeUsage/overview/RealtimeUsageEventsSection'

const RealtimeUsageOverview = (): JSX.Element => {
  const { translate } = useInternationalization()
  const {
    filters,
    now,
    refresh,
    autoRefreshSeconds,
    setAutoRefreshSeconds,
    reportFetching,
    isEnabled,
    isProductCatalog,
  } = useRealtimeUsageFilters()

  useAppDocumentTitle([translate('text_17465414264635ktqocy7leo')])

  return (
    <>
      <PageBannerHeaderWithBurgerMenu>
        <Typography variant="bodyHl" color="grey700">
          {translate('text_17465414264635ktqocy7leo')}
        </Typography>
      </PageBannerHeaderWithBurgerMenu>

      <FullscreenPage.Wrapper>
        <div className="flex flex-col gap-12">
          <div className="flex flex-col gap-6">
            <Typography variant="headline" color="grey700">
              {translate('text_17465414264635ktqocy7leo')}
            </Typography>

            <RealtimeUsageFilters
              availableFilters={getRealtimeUsageAvailableFilters({
                isProductCatalog,
                withDimensions: false,
              })}
              onRefresh={refresh}
              autoRefreshSeconds={autoRefreshSeconds}
              onAutoRefreshChange={setAutoRefreshSeconds}
            />
          </div>

          <RealtimeUsageFetchingContext.Provider value={reportFetching}>
            <RealtimeUsageEventsSection filters={filters} skip={!isEnabled} />
            <RealtimeUsageBillableMetricsSection filters={filters} now={now} skip={!isEnabled} />
          </RealtimeUsageFetchingContext.Provider>
        </div>
      </FullscreenPage.Wrapper>
    </>
  )
}

export default RealtimeUsageOverview
