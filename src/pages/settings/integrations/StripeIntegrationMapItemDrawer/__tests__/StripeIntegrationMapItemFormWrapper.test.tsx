import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'
import { BrowserRouter } from 'react-router'

import { COMBOBOX_LOADING_TEST_ID } from '~/components/form/ComboBox/ComboBoxInput'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  STRIPE_MAPPING_RELOAD_BUTTON_TEST_ID,
  StripeIntegrationMapItemFormWrapper,
} from '../StripeIntegrationMapItemFormWrapper'
import { toStripeOption } from '../toStripeOption'
import { useStripeIntegrationItems } from '../useStripeIntegrationItems'
import { stripeMappingDefaultValues } from '../validationSchema'

const mockRenderedOptions = jest.fn()

// Identity translate so the labels and help texts are asserted by their message key.
const mockTranslate = (key: string) => key

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: mockTranslate }),
}))

// The real ComboBox virtualizes its options (0px in jsdom), so the spy records the `data` the
// field is given instead.
jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const actual = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return {
    ComboBox: (props: ComboBoxProps) => {
      mockRenderedOptions(
        (props.data || [])
          .filter(({ hidden }) => !hidden)
          .map(({ label, description }) => `${label} | ${description}`),
      )

      return <actual.ComboBox {...props} virtualized={false} />
    },
  }
})

const lastOptions = (): string[] => (mockRenderedOptions.mock.calls.at(-1)?.[0] as string[]) ?? []

const INTEGRATION_ID = 'invoicing-integration-1'
const DEBOUNCE_MS = 700

const ITEMS_QUERY = 'getStripeIntegrationItems'
const RELOAD_MUTATION = 'triggerStripeIntegrationItemsRefetch'

const FIELD_LABEL_KEY = 'text_17987347368654b6nkjlm4wd'
const PLACEHOLDER_KEY = 'text_1784579021080kajutbc14la'
const NOTHING_LOADED_KEY = 'text_1798734736865cv1hy7dmw1r'
const NO_PRODUCT_KEY = 'text_1798734736866s1udizvk5cl'
const RELOAD_FAILED_KEY = 'text_1798734736866vjo3zp8j89n'

const API_CALLS = { externalId: 'prod_api', externalName: 'API calls' }
const PLATFORM_FEE = { externalId: 'prod_fee', externalName: 'Platform fee' }
const ARCHIVED = { externalId: 'prod_old', externalName: 'Old plan' }

type Product = typeof API_CALLS

// The id has to identify the product, not its position in a result set: Apollo normalises
// IntegrationItem by id, so an index-based id lets a search result overwrite another product.
const toApiItem = ({ externalId, externalName }: Product) => ({
  __typename: 'IntegrationItem',
  id: `item-${externalId}`,
  externalId,
  externalName,
})

const collectionOf = (products: Product[]) => ({
  __typename: 'IntegrationItemCollection',
  collection: products.map(toApiItem),
})

const stripeRefusal = new GraphQLError('Unprocessable Entity', {
  extensions: {
    code: 'third_party_error',
    status: 422,
    details: { error: 'Stripe did not return the products' },
  },
})

const getInput = (): HTMLInputElement =>
  document.querySelector('input[name="default.selectedElementValue"]') as HTMLInputElement

const reloadButton = (): HTMLElement => {
  const button = document.querySelector<HTMLElement>(
    `[data-test="${STRIPE_MAPPING_RELOAD_BUTTON_TEST_ID}"]`,
  )

  if (!button) throw new Error('No reload button')

  return button
}

const settle = async (ms = 50): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}

type Reload = { products: Product[] } | { refused: true }

const renderPicker = ({
  stored = [],
  reloads = [],
  selected,
  listDelayMs = 0,
  searchDelayMs = 0,
}: {
  // The products Lago holds before any reload.
  stored?: Product[]
  // What Stripe answers to each reload, in order.
  reloads?: Reload[]
  selected?: Product
  listDelayMs?: number
  searchDelayMs?: number
} = {}) => {
  mockRenderedOptions.mockClear()

  let storedProducts = stored
  const pendingReloads = [...reloads]
  const executedOperations = jest.fn()

  const client = new ApolloClient({
    link: new ApolloLink((operation) => {
      executedOperations(operation.operationName, operation.variables)

      if (operation.operationName === RELOAD_MUTATION) {
        const reload = pendingReloads.shift()

        return new Observable((observer) => {
          setTimeout(() => {
            if (!reload || 'refused' in reload) {
              observer.next({ data: null, errors: [stripeRefusal] })
            } else {
              storedProducts = reload.products
              observer.next({ data: { fetchIntegrationItems: collectionOf(reload.products) } })
            }
            observer.complete()
          }, 0)
        })
      }

      const { searchTerm } = operation.variables
      const matching = storedProducts.filter(
        ({ externalName }) =>
          !searchTerm || externalName.toLowerCase().includes(String(searchTerm).toLowerCase()),
      )

      return new Observable((observer) => {
        setTimeout(
          () => {
            observer.next({ data: { integrationItems: collectionOf(matching) } })
            observer.complete()
          },
          searchTerm ? searchDelayMs : listDelayMs,
        )
      })
    }),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: {
        fetchPolicy: 'cache-and-network',
        nextFetchPolicy: 'cache-first',
        errorPolicy: 'all',
      },
      mutate: { errorPolicy: 'all' },
    },
  })

  const Host = () => {
    const form = useAppForm({
      defaultValues: selected
        ? { default: { selectedElementValue: toStripeOption(selected).value } }
        : stripeMappingDefaultValues,
    })
    const { items, isLoading, reloadOutcome, refresh } = useStripeIntegrationItems(INTEGRATION_ID)

    return (
      <StripeIntegrationMapItemFormWrapper
        form={form}
        billingEntityKey="default"
        items={items}
        isLoading={isLoading}
        reloadOutcome={reloadOutcome}
        integrationId={INTEGRATION_ID}
        onRefresh={refresh}
      />
    )
  }

  render(
    <BrowserRouter basename="/">
      <ApolloProvider client={client}>
        <Host />
      </ApolloProvider>
    </BrowserRouter>,
  )

  const callsTo = (operationName: string) =>
    executedOperations.mock.calls.filter(([name]) => name === operationName)

  return {
    callsTo,
    // Searches run the same query with a term: the list is the query without one.
    listQueries: () => callsTo(ITEMS_QUERY).filter(([, { searchTerm }]) => !searchTerm),
    searchQueries: () => callsTo(ITEMS_QUERY).filter(([, { searchTerm }]) => !!searchTerm),
    user: userEvent.setup({ pointerEventsCheck: 0 }),
  }
}

describe('StripeIntegrationMapItemFormWrapper', () => {
  describe('GIVEN a connection whose products were never loaded', () => {
    it('THEN should offer nothing, say to reload, and not reload on its own', async () => {
      const { callsTo, listQueries } = renderPicker()

      await settle()

      expect(lastOptions()).toEqual([])
      expect(screen.getByText(NOTHING_LOADED_KEY)).toBeInTheDocument()
      expect(callsTo(RELOAD_MUTATION)).toHaveLength(0)
      expect(listQueries()).toEqual([
        [ITEMS_QUERY, { integrationId: INTEGRATION_ID, itemType: 'standard', limit: 1000 }],
      ])
    })

    it('THEN should name the field and its placeholder', async () => {
      renderPicker()

      await settle()

      expect(screen.getByText(FIELD_LABEL_KEY)).toBeInTheDocument()
      expect(getInput()).toHaveAttribute('placeholder', PLACEHOLDER_KEY)
    })

    describe('WHEN the reload brings products', () => {
      it('THEN should list each product by name with its Stripe id, and drop the help text', async () => {
        const { callsTo, listQueries, user } = renderPicker({
          reloads: [{ products: [API_CALLS, PLATFORM_FEE] }],
        })

        await settle()
        await user.click(reloadButton())
        await settle()

        expect(callsTo(RELOAD_MUTATION)).toEqual([
          [RELOAD_MUTATION, { input: { integrationId: INTEGRATION_ID } }],
        ])
        expect(listQueries()).toHaveLength(2)
        expect(lastOptions()).toEqual(['API calls | prod_api', 'Platform fee | prod_fee'])
        expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()
        expect(screen.queryByText(NO_PRODUCT_KEY)).not.toBeInTheDocument()
        expect(screen.queryByText(RELOAD_FAILED_KEY)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the reload finds no active product in the account', () => {
      it('THEN should say that the account has no active product', async () => {
        const { user } = renderPicker({ reloads: [{ products: [] }] })

        await settle()
        await user.click(reloadButton())
        await settle()

        expect(lastOptions()).toEqual([])
        expect(screen.getByText(NO_PRODUCT_KEY)).toBeInTheDocument()
        expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()
      })
    })

    describe('WHEN Stripe refuses the reload', () => {
      it('THEN should say that the products could not be loaded', async () => {
        const { user } = renderPicker({ reloads: [{ refused: true }] })

        await settle()
        await user.click(reloadButton())
        await settle()

        expect(screen.getByText(RELOAD_FAILED_KEY)).toBeInTheDocument()
        expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()
      })

      it('THEN should drop the message once a later reload works', async () => {
        const { user } = renderPicker({
          reloads: [{ refused: true }, { products: [API_CALLS] }],
        })

        await settle()
        await user.click(reloadButton())
        await settle()
        await user.click(reloadButton())
        await settle()

        expect(screen.queryByText(RELOAD_FAILED_KEY)).not.toBeInTheDocument()
        expect(lastOptions()).toEqual(['API calls | prod_api'])
      })
    })
  })

  describe('GIVEN a connection with stored products', () => {
    it('THEN should list them with no help text', async () => {
      renderPicker({ stored: [API_CALLS, PLATFORM_FEE] })

      await settle()

      expect(lastOptions()).toEqual(['API calls | prod_api', 'Platform fee | prod_fee'])
      expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()
    })

    describe('WHEN the list is still loading', () => {
      it('THEN should show the field and the reload button as busy, with no help text', async () => {
        renderPicker({ stored: [API_CALLS], listDelayMs: 200 })

        await settle(20)

        expect(
          document.querySelector(`[data-test="${COMBOBOX_LOADING_TEST_ID}"]`),
        ).toBeInTheDocument()
        expect(reloadButton()).toBeDisabled()
        expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()

        await settle(250)

        expect(reloadButton()).toBeEnabled()

        // The field holds its spinner for a minimum time, so that a fast answer does not blink.
        await settle(DEBOUNCE_MS)

        expect(
          document.querySelector(`[data-test="${COMBOBOX_LOADING_TEST_ID}"]`),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN Stripe refuses a reload', () => {
      it('THEN should keep the products it had and say that the reload failed', async () => {
        const { user } = renderPicker({ stored: [API_CALLS], reloads: [{ refused: true }] })

        await settle()
        await user.click(reloadButton())
        await settle()

        expect(lastOptions()).toEqual(['API calls | prod_api'])
        expect(screen.getByText(RELOAD_FAILED_KEY)).toBeInTheDocument()
      })
    })

    describe('WHEN a search runs', () => {
      it('THEN should ask the API and offer only the products it returns', async () => {
        const { searchQueries, user } = renderPicker({ stored: [API_CALLS, PLATFORM_FEE] })

        await settle()
        await user.type(getInput(), 'fee')
        await settle(DEBOUNCE_MS)

        expect(searchQueries().at(-1)).toEqual([
          ITEMS_QUERY,
          { integrationId: INTEGRATION_ID, itemType: 'standard', limit: 1000, searchTerm: 'fee' },
        ])
        expect(lastOptions()).toEqual(['Platform fee | prod_fee'])
      })

      // A search with no match says nothing about the account: the "no product" text is for it.
      it('THEN should say nothing about the account when nothing matches', async () => {
        const { user } = renderPicker({ stored: [API_CALLS] })

        await settle()
        await user.type(getInput(), 'zzz')
        await settle(DEBOUNCE_MS)

        expect(lastOptions()).toEqual([])
        expect(screen.queryByText(NOTHING_LOADED_KEY)).not.toBeInTheDocument()
        expect(screen.queryByText(NO_PRODUCT_KEY)).not.toBeInTheDocument()
      })
    })

    describe('WHEN a mapped field searches', () => {
      // Select-then-type, not delete-then-type: emptying the input is MUI's clear-selection
      // gesture, and a field with no selection drops its search on blur.
      const typeSearch = async (
        user: ReturnType<typeof renderPicker>['user'],
        term: string,
      ): Promise<void> => {
        const input = getInput()

        await user.click(input)
        input.setSelectionRange(0, input.value.length)
        await user.keyboard(term)
        await settle(DEBOUNCE_MS)
      }

      it('THEN should run no query when the term is cleared', async () => {
        const { user, callsTo, searchQueries } = renderPicker({
          stored: [API_CALLS, PLATFORM_FEE],
          selected: API_CALLS,
        })

        await settle()
        await typeSearch(user, 'platform')

        expect(searchQueries()).toHaveLength(1)
        const queriesAfterSearch = callsTo(ITEMS_QUERY).length

        // Under three characters useDebouncedSearch sends the search back to "no term": the
        // list is already held, so reading it again would only be thrown away.
        await typeSearch(user, 'pl')

        expect(callsTo(ITEMS_QUERY)).toHaveLength(queriesAfterSearch)
        expect(lastOptions()).toEqual(['API calls | prod_api', 'Platform fee | prod_fee'])
      })

      it('THEN should keep the list it shows until its own results arrive', async () => {
        const { user } = renderPicker({
          stored: [API_CALLS, PLATFORM_FEE],
          selected: API_CALLS,
          searchDelayMs: 1000,
        })

        await settle()
        await typeSearch(user, 'platform')

        expect(lastOptions()).toEqual(['API calls | prod_api', 'Platform fee | prod_fee'])

        await settle(1000)

        expect(lastOptions()).toEqual(['Platform fee | prod_fee'])
      })

      it('THEN should keep its mapping, without listing it among unrelated results', async () => {
        const { user } = renderPicker({
          stored: [API_CALLS, PLATFORM_FEE],
          selected: API_CALLS,
        })

        await settle()
        await typeSearch(user, 'platform')

        expect(lastOptions()).toEqual(['Platform fee | prod_fee'])

        await user.tab()

        expect(getInput()).toHaveValue('API calls')
      })

      it('THEN should keep its mapping when no result matches', async () => {
        const { user } = renderPicker({ stored: [API_CALLS], selected: API_CALLS })

        await settle()
        await typeSearch(user, 'nothingmatches')
        await user.tab()

        expect(getInput()).toHaveValue('API calls')
      })
    })

    describe('WHEN the mapped product is no longer in the list', () => {
      // `ComboBox` clears a field whose selected option leaves `data`: an archived product would
      // silently unmap on the next save.
      it('THEN should keep it selected and offered', async () => {
        renderPicker({ stored: [API_CALLS], selected: ARCHIVED })

        await settle()

        expect(getInput()).toHaveValue('Old plan')
        expect(lastOptions()).toEqual(['API calls | prod_api', 'Old plan | prod_old'])
      })

      it('THEN should keep it selected after a reload that does not return it', async () => {
        const { user } = renderPicker({
          stored: [API_CALLS],
          selected: ARCHIVED,
          reloads: [{ products: [PLATFORM_FEE] }],
        })

        await settle()
        await user.click(reloadButton())
        await settle()

        expect(getInput()).toHaveValue('Old plan')
        expect(lastOptions()).toEqual(['Platform fee | prod_fee', 'Old plan | prod_old'])
      })
    })
  })
})
