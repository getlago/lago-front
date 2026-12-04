import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import EmptyImage from '~/public/images/maneki/empty.svg'

type BillingEmptyStateProps = {
  title: string
  subtitle: string
  'data-test': string
}

export const BillingEmptyState = ({
  title,
  subtitle,
  'data-test': dataTest,
}: BillingEmptyStateProps): JSX.Element => (
  <div data-test={dataTest}>
    <GenericPlaceholder
      noMargins
      className="mx-auto py-12"
      title={title}
      subtitle={subtitle}
      image={<EmptyImage width="136" height="104" />}
    />
  </div>
)
