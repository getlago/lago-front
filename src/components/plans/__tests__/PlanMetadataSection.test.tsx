import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MAX_ITEM_METADATA_COUNT } from '~/components/metadata/constants'
import type { PlanFormType } from '~/hooks/plans/usePlanForm'
import { render } from '~/test-utils'

import {
  ADD_PLAN_METADATA_TEST_ID,
  PLAN_METADATA_ACCORDION_TEST_ID,
  PlanMetadataSection,
} from '../PlanMetadataSection'

type MetadataPair = { key: string; value?: string | null }

// Mutable value returned by the mocked useStore selector.
let mockMetadata: MetadataPair[] = []

jest.mock('@tanstack/react-form', () => ({
  useStore: (
    _store: unknown,
    selector: (state: { values: { metadata: MetadataPair[] } }) => unknown,
  ) => selector({ values: { metadata: mockMetadata } }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

// Capture the hook props + the opener so we can assert wiring.
const mockOpenDrawer = jest.fn()
let capturedDrawerProps: {
  copy?: unknown
  onSave: (values: { metadata: MetadataPair[] }) => void
  onDelete?: () => void
} = { onSave: jest.fn() }

jest.mock('~/components/metadata/useItemMetadataDrawer', () => ({
  useItemMetadataDrawer: (props: typeof capturedDrawerProps) => {
    capturedDrawerProps = props

    return { openDrawer: mockOpenDrawer }
  },
}))

const mockSetFieldValue = jest.fn()
const mockForm = { store: {}, setFieldValue: mockSetFieldValue } as unknown as PlanFormType

describe('PlanMetadataSection', () => {
  beforeEach(() => {
    mockMetadata = []
    mockOpenDrawer.mockClear()
    mockSetFieldValue.mockClear()
  })

  describe('GIVEN the plan has metadata', () => {
    beforeEach(() => {
      mockMetadata = [{ key: 'product_group', value: 'Premium Suite' }]
    })

    it('THEN should render the metadata accordion', () => {
      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.getByTestId(PLAN_METADATA_ACCORDION_TEST_ID)).toBeInTheDocument()
    })

    it('THEN should render the header add button', () => {
      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the plan has no metadata', () => {
    it('THEN should not render the accordion', () => {
      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.queryByTestId(PLAN_METADATA_ACCORDION_TEST_ID)).not.toBeInTheDocument()
    })

    it('THEN should render the inline add button', () => {
      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the add button is clicked', () => {
    describe('WHEN the plan has existing metadata', () => {
      it('THEN should open the drawer prefilled with the existing pairs', async () => {
        const user = userEvent.setup()

        mockMetadata = [{ key: 'product_group', value: 'Premium Suite' }]

        render(<PlanMetadataSection form={mockForm} />)

        await user.click(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID))

        expect(mockOpenDrawer).toHaveBeenCalledWith(
          { metadata: [{ key: 'product_group', value: 'Premium Suite' }] },
          { appendEmptyRow: true },
        )
      })

      it('THEN should coerce a null value to an empty string', async () => {
        const user = userEvent.setup()

        mockMetadata = [{ key: 'product_group', value: null }]

        render(<PlanMetadataSection form={mockForm} />)

        await user.click(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID))

        expect(mockOpenDrawer).toHaveBeenCalledWith(
          { metadata: [{ key: 'product_group', value: '' }] },
          { appendEmptyRow: true },
        )
      })
    })

    describe('WHEN the plan has no metadata', () => {
      it('THEN should open the drawer with an empty list', async () => {
        const user = userEvent.setup()

        render(<PlanMetadataSection form={mockForm} />)

        await user.click(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID))

        expect(mockOpenDrawer).toHaveBeenCalledWith({ metadata: [] }, { appendEmptyRow: true })
      })
    })
  })

  describe('GIVEN the drawer reports a save', () => {
    it('THEN should write the metadata back onto the form', () => {
      render(<PlanMetadataSection form={mockForm} />)

      capturedDrawerProps.onSave({ metadata: [{ key: 'a', value: 'b' }] })

      expect(mockSetFieldValue).toHaveBeenCalledWith('metadata', [{ key: 'a', value: 'b' }])
    })
  })

  describe('GIVEN the drawer reports a delete', () => {
    it('THEN should clear the metadata on the form', () => {
      render(<PlanMetadataSection form={mockForm} />)

      capturedDrawerProps.onDelete?.()

      expect(mockSetFieldValue).toHaveBeenCalledWith('metadata', [])
    })
  })

  describe('GIVEN the drawer copy', () => {
    it('THEN uses the default v1 copy, with no overrides', () => {
      render(<PlanMetadataSection form={mockForm} />)

      expect(capturedDrawerProps.copy).toBeUndefined()
    })
  })

  describe('GIVEN the pair cap', () => {
    const buildPairs = (count: number): MetadataPair[] =>
      Array.from({ length: count }, (_, index) => ({ key: `key_${index}`, value: 'value' }))

    it('WHEN the plan has 49 pairs THEN the add button is enabled', () => {
      mockMetadata = buildPairs(MAX_ITEM_METADATA_COUNT - 1)

      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID)).toBeEnabled()
    })

    it('WHEN the plan has 50 pairs THEN the add button is disabled', () => {
      mockMetadata = buildPairs(MAX_ITEM_METADATA_COUNT)

      render(<PlanMetadataSection form={mockForm} />)

      expect(screen.getByTestId(ADD_PLAN_METADATA_TEST_ID)).toBeDisabled()
    })
  })
})
