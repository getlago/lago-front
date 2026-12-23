import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { render } from '~/test-utils'

import {
  ITEM_METADATA_KEY_MAX_LENGTH,
  ITEM_METADATA_VALUE_MAX_LENGTH,
  MAX_ITEM_METADATA_COUNT,
} from '../constants'
import { MetadataRowsLayout } from '../MetadataRowsFieldGroup'
import {
  ITEM_METADATA_DRAWER_DELETE_ALL_TEST_ID,
  ITEM_METADATA_DRAWER_SAVE_TEST_ID,
  ItemMetadataDrawerCopy,
  useItemMetadataDrawer,
} from '../useItemMetadataDrawer'

const SAVE_BUTTON_TEST_ID = ITEM_METADATA_DRAWER_SAVE_TEST_ID

// Readable labels keyed by the real translation keys the component uses, so
// assertions never reference raw translation keys.
const LABELS: Record<string, string> = {
  text_63fcc3218d35b9377840f59b: 'Metadata', // title / add
  text_6405cac5c833dcf18cad0196: 'Add metadata', // save label (add mode)
  text_17295436903260tlyb1gp1i7: 'Save edits', // save label (edit mode)
  text_63fcc3218d35b9377840f5a3: 'Key',
  text_63fcc3218d35b9377840f5ab: 'Value',
  text_1784637373017e1som6d92em: 'Delete all',
  text_6411e6b530cb47007488b027: 'Cancel',
  text_63fcc3218d35b9377840f5a7: 'Enter a key',
  text_63fcc3218d35b9377840f5af: 'Enter a value',
  text_63fcc3218d35b9377840f5e1: 'Remove metadata',
  text_63fcc3218d35b9377840f5d9: 'Key must be a string under {{max}} characters',
  text_63fcc3218d35b9377840f5e5: 'Value must be a string of {{max}} characters maximum',
}

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data?: Record<string, unknown>) =>
      (LABELS[key] ?? key).replace('{{max}}', String(data?.max)),
  }),
}))

// ── Drawer mock: capture the open() config so we can render its children +
// actions and drive the real form living inside the component ──────────────
type DrawerConfig = {
  title: string
  children: ReactNode
  mainAction: ReactNode
  secondaryAction?: ReactNode
  form: { id: string; submit: () => void }
  onEntered?: (container: HTMLElement) => void
}
let capturedConfig: DrawerConfig | undefined
const mockOpen = jest.fn((config: DrawerConfig) => {
  capturedConfig = config
})
const mockClose = jest.fn()

jest.mock('~/core/form/scrollToFirstInputError', () => ({
  scrollToFirstInputError: jest.fn(),
}))

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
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

// Mirrors BaseDrawer: children + actions live inside the <form> whose submit
// is the captured form.submit, so the type="submit" SubmitButton works.
const CapturedDrawer = () => (
  <form
    id={capturedConfig?.form.id}
    onSubmit={(e) => {
      e.preventDefault()
      capturedConfig?.form.submit()
    }}
  >
    {capturedConfig?.children}
    {capturedConfig?.secondaryAction}
    {capturedConfig?.mainAction}
  </form>
)

describe('useItemMetadataDrawer', () => {
  beforeEach(() => {
    capturedConfig = undefined
    capturedDialogConfig = undefined
    mockOpen.mockClear()
    mockClose.mockClear()
    mockDialogOpen.mockClear()
  })

  type DrawerApi = ReturnType<typeof useItemMetadataDrawer>

  const renderDrawer = ({
    onSave = jest.fn(),
    onDelete,
    copy,
    layout,
  }: {
    onSave?: jest.Mock
    onDelete?: jest.Mock
    copy?: ItemMetadataDrawerCopy
    layout?: MetadataRowsLayout
  } = {}) => {
    const ref: { current: DrawerApi | undefined } = { current: undefined }

    const Host = () => {
      ref.current = useItemMetadataDrawer({
        description: 'Store pairs on this plan.',
        copy,
        layout,
        onSave,
        onDelete,
      })

      return null
    }

    render(<Host />)

    return { ref, onSave, onDelete }
  }

  describe('GIVEN the drawer is opened in add mode (no values)', () => {
    it('THEN should open the drawer with a title', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer())

      expect(mockOpen).toHaveBeenCalledTimes(1)
      expect(capturedConfig?.title).toBe('Metadata')
    })

    it('THEN should seed one empty row', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      expect(screen.getAllByRole('textbox')).toHaveLength(2)
    })

    it('THEN should label the save button as add', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Add metadata')
    })

    it('THEN should not render the delete button', () => {
      const { ref } = renderDrawer({ onDelete: jest.fn() })

      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      expect(screen.queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no copy overrides (v1 plan copy)', () => {
    it('WHEN opened in add mode THEN keeps the default title, submit label, placeholders and tooltip', () => {
      const { ref } = renderDrawer({ onDelete: jest.fn() })

      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      expect(capturedConfig?.title).toBe('Metadata')
      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Add metadata')
      expect(screen.getByPlaceholderText('Enter a key')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Enter a value')).toBeInTheDocument()
      expect(screen.getByLabelText('Remove metadata')).toBeInTheDocument()
    })

    it('WHEN opened in edit mode THEN keeps the default title and Save label', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer({ metadata: [{ key: 'a', value: 'b' }] }))
      render(<CapturedDrawer />)

      expect(capturedConfig?.title).toBe('Metadata')
      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Save edits')
    })
  })

  describe('GIVEN a copy set', () => {
    const copy: ItemMetadataDrawerCopy = {
      addTitle: 'Create metadata',
      editTitle: 'Edit metadata',
      addSubmitLabel: 'Create metadata',
      tableLabel: 'Metadata key/value',
      keyPlaceholder: 'Type a key',
      valuePlaceholder: 'Type a value',
      removeRowTooltip: 'Delete metadata',
    }

    it('WHEN opened in add mode THEN uses the create title and submit label and the table copy', () => {
      const { ref } = renderDrawer({ copy })

      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      expect(capturedConfig?.title).toBe('Create metadata')
      expect(screen.getAllByText('Create metadata').length).toBeGreaterThan(1)
      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Create metadata')
      expect(screen.getByText('Metadata key/value')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Type a key')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Type a value')).toBeInTheDocument()
      expect(screen.getByLabelText('Delete metadata')).toBeInTheDocument()
    })

    it('WHEN opened in edit mode THEN uses the edit title and Save edits, with no delete-all', () => {
      const { ref } = renderDrawer({ copy })

      act(() => ref.current?.openDrawer({ metadata: [{ key: 'a', value: 'b' }] }))
      render(<CapturedDrawer />)

      expect(capturedConfig?.title).toBe('Edit metadata')
      expect(screen.getByText('Edit metadata')).toBeInTheDocument()
      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Save edits')
      expect(screen.getByText('Key')).toBeInTheDocument()
      expect(screen.getByText('Metadata key/value')).toBeInTheDocument()
      expect(screen.queryByTestId(ITEM_METADATA_DRAWER_DELETE_ALL_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the metadata limits are exceeded', () => {
    const submitWith = async (metadata: Array<{ key: string; value: string }>) => {
      const user = userEvent.setup()
      const { ref } = renderDrawer({ onSave: jest.fn() })

      act(() => ref.current?.openDrawer({ metadata }))
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))
    }

    it('WHEN a key has 101 characters THEN shows the key length error', async () => {
      await submitWith([{ key: 'k'.repeat(101), value: 'v' }])

      expect(
        await screen.findByLabelText('Key must be a string under 100 characters'),
      ).toBeInTheDocument()
    })

    it('WHEN a value has 256 characters THEN shows the value length error', async () => {
      await submitWith([{ key: 'k', value: 'v'.repeat(256) }])

      expect(
        await screen.findByLabelText('Value must be a string of 255 characters maximum'),
      ).toBeInTheDocument()
    })
  })

  describe('GIVEN the layout option', () => {
    const metadata = [
      { key: 'region', value: 'eu' },
      { key: 'tier', value: 'gold' },
    ]

    it('WHEN no layout is given THEN should render the rows without a table', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer({ metadata }))
      render(<CapturedDrawer />)

      expect(screen.getAllByRole('textbox')).toHaveLength(4)
      expect(screen.queryByTestId('row-0')).not.toBeInTheDocument()
    })

    it('WHEN the table layout is given THEN should render one table row per pair', () => {
      const { ref } = renderDrawer({ layout: 'table' })

      act(() => ref.current?.openDrawer({ metadata }))
      render(<CapturedDrawer />)

      expect(within(screen.getByTestId('row-0')).getByDisplayValue('region')).toBeInTheDocument()
      expect(within(screen.getByTestId('row-1')).getByDisplayValue('tier')).toBeInTheDocument()
      expect(screen.queryByTestId('row-2')).not.toBeInTheDocument()
    })

    it('WHEN the table layout is given and a key is too long THEN should flag the cell of that row', async () => {
      const user = userEvent.setup()
      const { ref } = renderDrawer({ layout: 'table' })

      act(() =>
        ref.current?.openDrawer({
          metadata: [
            { key: 'region', value: 'eu' },
            { key: 'k'.repeat(ITEM_METADATA_KEY_MAX_LENGTH + 1), value: 'v' },
          ],
        }),
      )
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      expect(
        await within(screen.getByTestId('row-1')).findByLabelText(
          'Key must be a string under 100 characters',
        ),
      ).toBeInTheDocument()
      expect(
        within(screen.getByTestId('row-0')).queryByLabelText(
          'Key must be a string under 100 characters',
        ),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the drawer is opened in edit mode (with values)', () => {
    const values = { metadata: [{ key: 'product_group', value: 'Premium Suite' }] }

    it('THEN should prefill the existing pair', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      expect(screen.getByDisplayValue('product_group')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Premium Suite')).toBeInTheDocument()
    })

    it('THEN should label the save button as edit', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      expect(screen.getByTestId(SAVE_BUTTON_TEST_ID)).toHaveTextContent('Save edits')
    })

    it('THEN should render the delete button when onDelete is provided', () => {
      const { ref } = renderDrawer({ onDelete: jest.fn() })

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      expect(screen.getByRole('button', { name: 'Delete all' })).toBeInTheDocument()
    })
  })

  describe('GIVEN a valid edit and the save button is clicked', () => {
    const values = { metadata: [{ key: 'product_group', value: 'Premium Suite' }] }

    it('THEN should call onSave with the metadata and close the drawer', async () => {
      const user = userEvent.setup()
      const { ref, onSave } = renderDrawer({ onSave: jest.fn() })

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith(values)
      })
      expect(mockClose).toHaveBeenCalled()
    })

    it('THEN should keep the drawer open when onSave returns false', async () => {
      const user = userEvent.setup()
      const onSave = jest.fn(() => false)
      const { ref } = renderDrawer({ onSave })

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledTimes(1)
      })
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN an invalid add and the save button is clicked', () => {
    it('THEN should not call onSave (validation blocks submission)', async () => {
      const user = userEvent.setup()
      const { ref, onSave } = renderDrawer({ onSave: jest.fn() })

      // add mode seeds one empty row → required key/value fail validation
      act(() => ref.current?.openDrawer())
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      expect(onSave).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
      expect(scrollToFirstInputError).toHaveBeenCalledWith(
        'item-metadata-drawer-form',
        expect.any(Object),
      )
    })
  })

  describe('GIVEN the drawer is opened with appendEmptyRow', () => {
    const values = { metadata: [{ key: 'product_group', value: 'Premium Suite' }] }

    it('THEN should append one empty ready-to-type row after the existing pairs', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer(values, { appendEmptyRow: true }))
      render(<CapturedDrawer />)

      // 1 existing pair + 1 empty row → 4 textboxes
      expect(screen.getAllByRole('textbox')).toHaveLength(4)
      expect(screen.getByDisplayValue('product_group')).toBeInTheDocument()
    })

    it('THEN should block the save with a validation error when the appended row is left empty', async () => {
      const user = userEvent.setup()
      const { ref, onSave } = renderDrawer({ onSave: jest.fn() })

      act(() => ref.current?.openDrawer(values, { appendEmptyRow: true }))
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      expect(onSave).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })

    it('THEN should focus the key input of the appended row once the drawer is entered', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer(values, { appendEmptyRow: true }))
      render(<CapturedDrawer />)

      act(() => capturedConfig?.onEntered?.(document.body))

      // Last key input = the appended empty row
      const keyInputs = document.querySelectorAll<HTMLInputElement>('input[id$=".key"]')

      expect(keyInputs[keyInputs.length - 1]).toHaveFocus()
    })

    it('THEN should not steal the focus when opened from the Edit action', () => {
      const { ref } = renderDrawer()

      act(() => ref.current?.openDrawer(values))
      render(<CapturedDrawer />)

      act(() => capturedConfig?.onEntered?.(document.body))

      const keyInputs = document.querySelectorAll<HTMLInputElement>('input[id$=".key"]')

      expect(keyInputs[keyInputs.length - 1]).not.toHaveFocus()
    })

    it('THEN should save all pairs once the appended row is filled', async () => {
      const user = userEvent.setup()
      const { ref, onSave } = renderDrawer({ onSave: jest.fn() })

      act(() => ref.current?.openDrawer(values, { appendEmptyRow: true }))
      render(<CapturedDrawer />)

      const [, , emptyKey, emptyValue] = screen.getAllByRole('textbox')

      await user.type(emptyKey, 'tier')
      await user.type(emptyValue, 'Gold')
      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      await waitFor(() => {
        expect(onSave).toHaveBeenCalledWith({
          metadata: [...values.metadata, { key: 'tier', value: 'Gold' }],
        })
      })
      expect(mockClose).toHaveBeenCalled()
    })
  })

  describe('GIVEN the server-side limits', () => {
    const saveWith = async (metadata: Array<{ key: string; value: string }>) => {
      const user = userEvent.setup()
      const { ref, onSave } = renderDrawer({ onSave: jest.fn() })

      act(() => ref.current?.openDrawer({ metadata }))
      render(<CapturedDrawer />)

      await user.click(screen.getByTestId(SAVE_BUTTON_TEST_ID))

      return onSave
    }

    it.each([
      [
        'a key over the max length',
        [{ key: 'k'.repeat(ITEM_METADATA_KEY_MAX_LENGTH + 1), value: 'v' }],
      ],
      [
        'a value over the max length',
        [{ key: 'k', value: 'v'.repeat(ITEM_METADATA_VALUE_MAX_LENGTH + 1) }],
      ],
      [
        'a duplicated key',
        [
          { key: 'region', value: 'eu' },
          { key: 'region', value: 'us' },
        ],
      ],
    ])('WHEN a pair has %s THEN should block the save', async (_, metadata) => {
      const onSave = await saveWith(metadata)

      expect(onSave).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })

    it('WHEN key and value are exactly at the max length THEN should save', async () => {
      const metadata = [
        {
          key: 'k'.repeat(ITEM_METADATA_KEY_MAX_LENGTH),
          value: 'v'.repeat(ITEM_METADATA_VALUE_MAX_LENGTH),
        },
      ]
      const onSave = await saveWith(metadata)

      await waitFor(() => expect(onSave).toHaveBeenCalledWith({ metadata }))
    })

    const maxedOut = Array.from({ length: MAX_ITEM_METADATA_COUNT }, (_, index) => ({
      key: `key_${index}`,
      value: `value_${index}`,
    }))

    it('WHEN the max count of pairs is saved THEN should save', async () => {
      const onSave = await saveWith(maxedOut)

      await waitFor(() => expect(onSave).toHaveBeenCalledWith({ metadata: maxedOut }))
    })
  })

  describe('GIVEN the delete button is clicked', () => {
    it('THEN should ask for confirmation before deleting', async () => {
      const user = userEvent.setup()
      const onDelete = jest.fn(() => Promise.resolve(true))
      const { ref } = renderDrawer({ onDelete })

      act(() => ref.current?.openDrawer({ metadata: [{ key: 'k', value: 'v' }] }))
      render(<CapturedDrawer />)

      await user.click(screen.getByRole('button', { name: 'Delete all' }))

      // Only the confirmation dialog opened, nothing deleted yet
      expect(mockDialogOpen).toHaveBeenCalledTimes(1)
      expect(onDelete).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })

    it('THEN should call onDelete and close the drawer once confirmed', async () => {
      const user = userEvent.setup()
      const onDelete = jest.fn(() => Promise.resolve(true))
      const { ref } = renderDrawer({ onDelete })

      act(() => ref.current?.openDrawer({ metadata: [{ key: 'k', value: 'v' }] }))
      render(<CapturedDrawer />)

      await user.click(screen.getByRole('button', { name: 'Delete all' }))
      await act(async () => capturedDialogConfig?.onAction())

      expect(onDelete).toHaveBeenCalledTimes(1)
      await waitFor(() => {
        expect(mockClose).toHaveBeenCalled()
      })
    })

    it('THEN should keep the drawer open when onDelete returns false', async () => {
      const user = userEvent.setup()
      const onDelete = jest.fn(() => Promise.resolve(false))
      const { ref } = renderDrawer({ onDelete })

      act(() => ref.current?.openDrawer({ metadata: [{ key: 'k', value: 'v' }] }))
      render(<CapturedDrawer />)

      await user.click(screen.getByRole('button', { name: 'Delete all' }))
      await act(async () => capturedDialogConfig?.onAction())

      await waitFor(() => {
        expect(onDelete).toHaveBeenCalledTimes(1)
      })
      expect(mockClose).not.toHaveBeenCalled()
    })
  })
})
