import { MockedProvider } from '@apollo/client/testing'
import NiceModal from '@ebay/nice-modal-react'
import { act, configure, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { FORM_DIALOG_NAME } from '~/components/dialogs/const'
import FormDialog from '~/components/dialogs/FormDialog'
import { MAX_ITEM_METADATA_COUNT } from '~/components/metadata/constants'
import type { UseItemMetadataDrawerProps } from '~/components/metadata/useItemMetadataDrawer'

import { planDetailsV2Fixture } from './fixtures'

import { ADD_PLAN_METADATA_V2_TEST_ID, MetadataAccordion } from '../accordions/MetadataAccordion'

NiceModal.register(FORM_DIALOG_NAME, FormDialog)

configure({ testIdAttribute: 'data-test' })

// ── Drawer mock ────────────────────────────────────────────────────────────────
const mockOpenDrawer = jest.fn()
let mockDrawerProps: UseItemMetadataDrawerProps = { description: '', onSave: jest.fn() }

jest.mock('~/components/metadata/useItemMetadataDrawer', () => ({
  useItemMetadataDrawer: (props: UseItemMetadataDrawerProps) => {
    mockDrawerProps = props

    return { openDrawer: mockOpenDrawer }
  },
}))

// ── Hook mocks ─────────────────────────────────────────────────────────────────
const mockSetFieldValue = jest.fn()
const mockApplyAndSubmit = jest.fn()

jest.mock('~/hooks/plans/useUpdatePlanWithCascade', () => ({
  useUpdatePlanWithCascade: () => ({
    form: {
      reset: jest.fn(),
      setFieldValue: mockSetFieldValue,
      state: { values: { metadata: [] } },
    },
    applyAndSubmit: mockApplyAndSubmit,
  }),
  buildUpdatePlanFormDefaults: () => ({}),
}))

const mockHasPermissions = jest.fn().mockReturnValue(true)

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

// ── Confirmation dialog mock: capture the config so tests can confirm ────────
type DialogConfig = { onAction: () => Promise<void> }
let capturedDialogConfig: DialogConfig | undefined
const mockDialogOpen = jest.fn((config: DialogConfig) => {
  capturedDialogConfig = config
})

jest.mock('~/components/dialogs/CentralizedDialog', () => ({
  useCentralizedDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

// ── Test wrapper ───────────────────────────────────────────────────────────────
const Wrapper = ({ children }: { children: ReactNode }) => (
  <MockedProvider mocks={[]} addTypename={false}>
    <NiceModal.Provider>{children}</NiceModal.Provider>
  </MockedProvider>
)

// ── Fixtures ───────────────────────────────────────────────────────────────────
const existingMetadata = [
  { __typename: 'ItemMetadata' as const, key: 'product_group', value: 'Premium Suite' },
  { __typename: 'ItemMetadata' as const, key: 'display_order', value: '2' },
]

const planWithMetadata = {
  ...planDetailsV2Fixture,
  metadata: existingMetadata,
}

describe('MetadataAccordion', () => {
  beforeEach(() => {
    capturedDialogConfig = undefined
    mockDialogOpen.mockClear()
    mockOpenDrawer.mockClear()
    mockSetFieldValue.mockClear()
    mockApplyAndSubmit.mockReset().mockImplementation((mutate: () => void) => {
      mutate()
      return Promise.resolve(true)
    })
    mockHasPermissions.mockReset().mockReturnValue(true)
  })

  it('renders the section anchor and the metadata rows once expanded', async () => {
    const user = userEvent.setup()

    const { container } = render(<MetadataAccordion plan={planWithMetadata} />, {
      wrapper: Wrapper,
    })

    expect(container.querySelector('#metadata')).not.toBeNull()

    // The accordion content is unmounted while collapsed — expand it first
    const expandButton = container.querySelector('[data-test="open-charge"]')

    expect(expandButton).not.toBeNull()
    await user.click(expandButton as Element)

    expect(screen.getByText('product_group')).toBeInTheDocument()
    expect(screen.getByText('Premium Suite')).toBeInTheDocument()
    expect(screen.getByText('display_order')).toBeInTheDocument()
  })

  it('does not render the accordion card when the plan has no metadata', () => {
    render(<MetadataAccordion plan={{ ...planDetailsV2Fixture, metadata: [] }} />, {
      wrapper: Wrapper,
    })

    expect(screen.queryByText('product_group')).not.toBeInTheDocument()
  })

  // Regression: the header "Add metadata" button must open the drawer with the
  // pre-existing pairs — an empty drawer would overwrite them on save.
  it('opens the drawer prefilled with existing metadata from the header Add button', async () => {
    const user = userEvent.setup()

    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    await user.click(screen.getByRole('button', { name: 'text_6405cac5c833dcf18cad0196' }))

    expect(mockOpenDrawer).toHaveBeenCalledWith(
      {
        metadata: [
          { key: 'product_group', value: 'Premium Suite' },
          { key: 'display_order', value: '2' },
        ],
      },
      { appendEmptyRow: true },
    )
  })

  it('opens the drawer prefilled with existing metadata from the Edit menu action', async () => {
    const user = userEvent.setup()

    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    await user.click(screen.getByRole('button', { name: 'actions' }))
    await user.click(screen.getByRole('button', { name: 'text_63e51ef4985f0ebd75c212fc' }))

    expect(mockOpenDrawer).toHaveBeenCalledWith({
      metadata: [
        { key: 'product_group', value: 'Premium Suite' },
        { key: 'display_order', value: '2' },
      ],
    })
  })

  it('clears the metadata through applyAndSubmit once the Delete all action is confirmed', async () => {
    const user = userEvent.setup()

    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    await user.click(screen.getByRole('button', { name: 'actions' }))
    await user.click(screen.getByRole('button', { name: 'text_1784637373017e1som6d92em' }))

    // Only the confirmation dialog opened, nothing deleted yet
    expect(mockDialogOpen).toHaveBeenCalledTimes(1)
    expect(mockApplyAndSubmit).not.toHaveBeenCalled()

    await act(async () => capturedDialogConfig?.onAction())

    expect(mockApplyAndSubmit).toHaveBeenCalledTimes(1)
    expect(mockSetFieldValue).toHaveBeenCalledWith('metadata', [])
  })

  // Adding metadata submits through updatePlan (plans:update) - there is no
  // plans:create for a plan sub-resource, so plansCreate alone must not hide it.
  it('does not render the Add action when plansUpdate permission is missing', () => {
    mockHasPermissions.mockImplementation((perms: string[]) => !perms.includes('plansUpdate'))

    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    expect(
      screen.queryByRole('button', { name: 'text_6405cac5c833dcf18cad0196' }),
    ).not.toBeInTheDocument()
  })

  it('keeps the Add action visible when only plansCreate is missing', () => {
    mockHasPermissions.mockImplementation((perms: string[]) => !perms.includes('plansCreate'))

    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    expect(
      screen.getByRole('button', { name: 'text_6405cac5c833dcf18cad0196' }),
    ).toBeInTheDocument()
  })

  it('hands the drawer the v1 copy (no overrides) and wires save and delete-all to the plan update', async () => {
    render(<MetadataAccordion plan={planWithMetadata} />, { wrapper: Wrapper })

    expect(mockDrawerProps.copy).toBeUndefined()

    await act(async () => {
      await mockDrawerProps.onSave({ metadata: [{ key: 'a', value: 'b' }] })
    })

    expect(mockSetFieldValue).toHaveBeenCalledWith('metadata', [{ key: 'a', value: 'b' }])

    await act(async () => {
      await mockDrawerProps.onDelete?.()
    })

    expect(mockSetFieldValue).toHaveBeenCalledWith('metadata', [])
  })

  describe('GIVEN the pair cap', () => {
    const buildPlan = (count: number): typeof planDetailsV2Fixture => ({
      ...planDetailsV2Fixture,
      metadata: Array.from({ length: count }, (_, index) => ({
        __typename: 'ItemMetadata' as const,
        key: `key_${index}`,
        value: 'value',
      })),
    })

    it('WHEN the plan has 49 pairs THEN the Add action is enabled', () => {
      render(<MetadataAccordion plan={buildPlan(MAX_ITEM_METADATA_COUNT - 1)} />, {
        wrapper: Wrapper,
      })

      expect(screen.getByTestId(ADD_PLAN_METADATA_V2_TEST_ID)).toBeEnabled()
    })

    it('WHEN the plan has 50 pairs THEN the Add action is disabled', () => {
      render(<MetadataAccordion plan={buildPlan(MAX_ITEM_METADATA_COUNT)} />, {
        wrapper: Wrapper,
      })

      expect(screen.getByTestId(ADD_PLAN_METADATA_V2_TEST_ID)).toBeDisabled()
    })
  })
})
