import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'

import { toStripeOption } from '../toStripeOption'

describe('toStripeOption', () => {
  it('shows the product name with its id underneath', () => {
    const option = toStripeOption({ externalId: 'prod_api', externalName: 'API calls' })

    expect(option.label).toBe('API calls')
    expect(option.description).toBe('prod_api')
  })

  it('carries the id and the name of the product, and no account code', () => {
    const option = toStripeOption({ externalId: 'prod_api', externalName: 'API calls' })

    expect(extractOptionValue(option.value)).toEqual({
      externalId: 'prod_api',
      externalName: 'API calls',
      externalAccountCode: '',
    })
  })

  it.each([null, undefined, ''])('falls back to the id for a product named %p', (externalName) => {
    const option = toStripeOption({ externalId: 'prod_api', externalName })

    expect(option.label).toBe('prod_api')
    expect(extractOptionValue(option.value).externalName).toBe('')
  })
})
