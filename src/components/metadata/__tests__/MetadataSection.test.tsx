import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import {
  MetadataPair,
  MetadataSection,
  MetadataSectionProps,
} from '~/components/metadata/MetadataSection'
import {
  ItemMetadataFormValues,
  UseItemMetadataDrawerProps,
} from '~/components/metadata/useItemMetadataDrawer'
import { addToast } from '~/core/apolloClient'
import { AllTheProviders } from '~/test-utils'

const NAME = 'wallet-metadata'
const ACTION_TEST_ID = 'wallet-metadata-action'

const mockOpenDrawer = jest.fn()
let mockDrawerProps: UseItemMetadataDrawerProps

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/components/metadata/useItemMetadataDrawer', () => ({
  useItemMetadataDrawer: (props: UseItemMetadataDrawerProps) => {
    mockDrawerProps = props

    return { openDrawer: mockOpenDrawer }
  },
}))

const LABELS = {
  subtitle: 'Key-value pairs on this wallet',
  emptyStateSubtitle: 'Wallet metadata will appear here',
  successToast: 'Wallet metadata saved',
  drawerDescription: 'Store pairs on this wallet',
} satisfies Partial<MetadataSectionProps>

const buildPairs = (count: number): MetadataPair[] =>
  Array.from({ length: count }, (_, index) => ({
    key: `key_${String(index + 1).padStart(2, '0')}`,
    value: `value_${index + 1}`,
  }))

const delayed = <T,>(value: T, ms = 30): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms))

const wait = (ms: number): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })

const buildProps = (overrides: Partial<MetadataSectionProps> = {}): MetadataSectionProps => ({
  name: NAME,
  actionTestId: ACTION_TEST_ID,
  itemId: 'wallet-1',
  metadata: [],
  hasError: false,
  canEdit: true,
  readFresh: jest.fn().mockResolvedValue([]),
  save: jest.fn().mockResolvedValue({ isSaved: true }),
  ...LABELS,
  ...overrides,
})

const renderSection = (overrides: Partial<MetadataSectionProps> = {}) => {
  const props = buildProps(overrides)
  const utils = render(
    <AllTheProviders>
      <MetadataSection {...props} />
    </AllTheProviders>,
  )

  const rerenderWith = (next: Partial<MetadataSectionProps>): void =>
    utils.rerender(
      <AllTheProviders>
        <MetadataSection {...props} {...next} />
      </AllTheProviders>,
    )

  return { ...utils, props, rerenderWith }
}

const save = async (values: ItemMetadataFormValues): Promise<boolean | void> => {
  let result: boolean | void = undefined

  await act(async () => {
    result = await mockDrawerProps.onSave(values)
  })

  return result
}

describe('MetadataSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN the metadata is loading', () => {
    it('THEN should render skeletons and no action nor empty state', () => {
      const { container } = renderSection({ metadata: undefined })

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
      expect(screen.queryByTestId(ACTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByText('Metadata')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the metadata failed to load', () => {
    it('THEN should render the error state without skeleton nor action', () => {
      const { container } = renderSection({ metadata: undefined, hasError: true })

      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(ACTION_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no metadata', () => {
    it('THEN should render the generic title and empty state title with the given subtitles', async () => {
      renderSection({ metadata: [] })

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
      expect(screen.getByText('Metadata')).toBeInTheDocument()
      expect(screen.getByText(LABELS.subtitle)).toBeInTheDocument()
      expect(screen.getByText('No metadata have been added yet')).toBeInTheDocument()
      expect(screen.getByText(LABELS.emptyStateSubtitle)).toBeInTheDocument()
    })

    it('THEN should show the Add action', async () => {
      renderSection({ metadata: [] })

      expect(await screen.findByTestId(ACTION_TEST_ID)).toHaveTextContent('Add metadata')
    })
  })

  describe('GIVEN some metadata', () => {
    it('THEN should render one row per pair with a dash for a null value', async () => {
      renderSection({
        metadata: [
          { key: 'region', value: 'eu' },
          { key: 'tier', value: null },
        ],
      })

      expect(await screen.findByText('region')).toBeInTheDocument()
      expect(screen.getByText('eu')).toBeInTheDocument()
      expect(screen.getByText('tier')).toBeInTheDocument()
      expect(screen.getByText('-')).toBeInTheDocument()
    })

    it('THEN should show the Edit action', async () => {
      renderSection({ metadata: [{ key: 'region', value: 'eu' }] })

      expect(await screen.findByTestId(ACTION_TEST_ID)).toHaveTextContent('Edit metadata')
    })

    describe('WHEN canEdit is false', () => {
      it('THEN should hide the action', () => {
        renderSection({ metadata: [{ key: 'region', value: 'eu' }], canEdit: false })

        expect(screen.getByText('region')).toBeInTheDocument()
        expect(screen.queryByTestId(ACTION_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN more than one page of pairs', () => {
    it('THEN should show the first 20 rows of 21', async () => {
      renderSection({ metadata: buildPairs(21) })

      expect(await screen.findByText('key_20')).toBeInTheDocument()
      expect(screen.queryByText('key_21')).not.toBeInTheDocument()
      expect(screen.getByText('1-20 of 21 results')).toBeInTheDocument()
    })

    describe('WHEN the URL holds page 2', () => {
      it('THEN should show the rows of the second page', async () => {
        window.history.pushState({}, '', '/?page=2')

        renderSection({ metadata: buildPairs(30) })

        expect(await screen.findByText('key_21')).toBeInTheDocument()
        expect(screen.getByText('key_30')).toBeInTheDocument()
        expect(screen.queryByText('key_20')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the drawer configuration', () => {
    it('THEN should pass the given drawer description and the generic drawer copy', () => {
      renderSection()

      expect(mockDrawerProps.description).toBe(LABELS.drawerDescription)
      expect(mockDrawerProps.copy).toEqual({
        addTitle: expect.any(String),
        editTitle: expect.any(String),
        addSubmitLabel: expect.any(String),
        tableLabel: expect.any(String),
        keyPlaceholder: expect.any(String),
        valuePlaceholder: expect.any(String),
        removeRowTooltip: expect.any(String),
      })
      expect(mockDrawerProps.onDelete).toBeUndefined()
    })

    it('THEN should leave the drawer layout unset when no drawerLayout is given', () => {
      renderSection()

      expect(mockDrawerProps.layout).toBeUndefined()
    })

    it('THEN should forward the given drawerLayout to the drawer', () => {
      renderSection({ drawerLayout: 'table' })

      expect(mockDrawerProps.layout).toBe('table')
    })
  })

  describe('GIVEN the action is clicked', () => {
    describe('WHEN the fresh read succeeds', () => {
      it('THEN should seed the drawer from the read, not from the loaded props, with null values as empty strings', async () => {
        const user = userEvent.setup()
        const readFresh = jest.fn().mockResolvedValue([
          { key: 'region', value: 'eu' },
          { key: 'tier', value: null },
        ])

        renderSection({ metadata: [{ key: 'stale', value: 'old' }], readFresh })

        await user.click(screen.getByTestId(ACTION_TEST_ID))

        await waitFor(() =>
          expect(mockOpenDrawer).toHaveBeenCalledWith({
            metadata: [
              { key: 'region', value: 'eu' },
              { key: 'tier', value: '' },
            ],
          }),
        )
        expect(readFresh).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the fresh read fails', () => {
      it('THEN should raise a danger toast and not open the drawer', async () => {
        const user = userEvent.setup()

        renderSection({ readFresh: jest.fn().mockRejectedValue(new Error('network down')) })

        await user.click(screen.getByTestId(ACTION_TEST_ID))

        await waitFor(() =>
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
        )
        expect(mockOpenDrawer).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the action is double clicked during the read', () => {
      it('THEN should read and open once', async () => {
        const user = userEvent.setup()
        const readFresh = jest.fn(() => delayed<MetadataPair[]>([]))

        renderSection({ readFresh })

        await user.dblClick(screen.getByTestId(ACTION_TEST_ID))
        await wait(60)

        expect(readFresh).toHaveBeenCalledTimes(1)
        expect(mockOpenDrawer).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN another item is shown before the read returns', () => {
      it('THEN should ignore the stale read', async () => {
        const user = userEvent.setup()
        const { rerenderWith } = renderSection({
          readFresh: jest.fn(() => delayed<MetadataPair[]>([{ key: 'region', value: 'eu' }])),
        })

        await user.click(screen.getByTestId(ACTION_TEST_ID))
        rerenderWith({ itemId: 'wallet-2' })
        await wait(60)

        expect(mockOpenDrawer).not.toHaveBeenCalled()
      })

      it('THEN should not toast a stale failed read', async () => {
        const user = userEvent.setup()
        const { rerenderWith } = renderSection({
          readFresh: jest.fn(
            () =>
              new Promise<MetadataPair[]>((_, reject) =>
                setTimeout(() => reject(new Error('network down')), 30),
              ),
          ),
        })

        await user.click(screen.getByTestId(ACTION_TEST_ID))
        rerenderWith({ itemId: 'wallet-2' })
        await wait(60)

        expect(addToast).not.toHaveBeenCalled()
        expect(mockOpenDrawer).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the section unmounts before the read returns', () => {
      it('THEN should not open the drawer', async () => {
        const user = userEvent.setup()
        const { unmount } = renderSection({
          readFresh: jest.fn(() => delayed<MetadataPair[]>([])),
        })

        await user.click(screen.getByTestId(ACTION_TEST_ID))
        unmount()
        await wait(60)

        expect(mockOpenDrawer).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the drawer saves', () => {
    const values = { metadata: [{ key: 'a', value: 'b' }] }

    describe('WHEN the save succeeds', () => {
      it('THEN should pass the values, toast the given success message and let the drawer close', async () => {
        const saveFn = jest.fn().mockResolvedValue({ isSaved: true })

        renderSection({ save: saveFn })

        expect(await save(values)).toBe(true)
        expect(saveFn).toHaveBeenCalledWith(values)
        expect(addToast).toHaveBeenCalledWith({ severity: 'success', message: LABELS.successToast })
      })
    })

    describe('WHEN the save fails', () => {
      it.each([
        ['without errors', { isSaved: false }],
        [
          'with an error the error link silences',
          {
            isSaved: false,
            errors: [new GraphQLError('Refused', { extensions: { code: 'forbidden' } })],
          },
        ],
        [
          'with an unprocessable entity error',
          {
            isSaved: false,
            errors: [new GraphQLError('Invalid', { extensions: { code: 'unprocessable_entity' } })],
          },
        ],
      ])('THEN should keep the drawer open with one danger toast %s', async (_, result) => {
        renderSection({ save: jest.fn().mockResolvedValue(result) })

        expect(await save(values)).toBe(false)
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })

      it('THEN should keep the drawer open with one danger toast when save throws', async () => {
        renderSection({ save: jest.fn().mockRejectedValue(new Error('network down')) })

        expect(await save(values)).toBe(false)
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })

      it.each(['not_found', 'unauthorized'])(
        'THEN should keep the drawer open and leave the %s toast to the global error handling',
        async (code) => {
          renderSection({
            save: jest.fn().mockResolvedValue({
              isSaved: false,
              errors: [new GraphQLError('Error', { extensions: { code } })],
            }),
          })

          expect(await save(values)).toBe(false)
          expect(addToast).not.toHaveBeenCalled()
        },
      )
    })
  })
})
