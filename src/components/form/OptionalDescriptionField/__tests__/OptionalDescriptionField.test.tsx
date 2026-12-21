import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { useAppForm } from '~/hooks/forms/useAppform'
import { render } from '~/test-utils'

import OptionalDescriptionField from '../OptionalDescriptionField'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

const SHOW_TEST_ID = 'show-description'
const REMOVE_TEST_ID = 'remove-description'
const INPUT_TEST_ID = 'description-input'

const useTestForm = (description: string) => useAppForm({ defaultValues: { description } })

let formRef: ReturnType<typeof useTestForm> | null = null

const Wrapper = ({ description = '', label }: { description?: string; label?: string }) => {
  const form = useTestForm(description)

  formRef = form

  return (
    <form.AppForm>
      <OptionalDescriptionField
        form={form}
        fields={{ description: 'description' }}
        label={label}
        inputDataTest={INPUT_TEST_ID}
        removeDataTest={REMOVE_TEST_ID}
        showDataTest={SHOW_TEST_ID}
      />
    </form.AppForm>
  )
}

describe('OptionalDescriptionField', () => {
  afterEach(() => {
    formRef = null
  })

  describe('GIVEN an empty description', () => {
    it('THEN should show only the add button', async () => {
      await act(() => render(<Wrapper />))

      expect(screen.getByTestId(SHOW_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(INPUT_TEST_ID)).not.toBeInTheDocument()
    })

    describe('WHEN the add button is clicked', () => {
      it('THEN should reveal the input with the default label', async () => {
        await act(() => render(<Wrapper />))

        await userEvent.click(screen.getByTestId(SHOW_TEST_ID))

        expect(screen.getByTestId(INPUT_TEST_ID)).toBeInTheDocument()
        expect(screen.getByText('text_629728388c4d2300e2d380f1')).toBeInTheDocument()
        expect(screen.queryByTestId(SHOW_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the revealed input is removed without typing', () => {
      it('THEN should keep the field pristine', async () => {
        await act(() => render(<Wrapper />))

        await userEvent.click(screen.getByTestId(SHOW_TEST_ID))
        await userEvent.click(screen.getByTestId(REMOVE_TEST_ID))

        // Guards the discard-changes prompt arming after a no-op add then remove.
        expect(formRef?.state.isDirty).toBe(false)
        expect(screen.getByTestId(SHOW_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a prefilled description', () => {
    it('THEN should show the input revealed', async () => {
      await act(() => render(<Wrapper description="Existing" />))

      expect(screen.getByTestId(INPUT_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(SHOW_TEST_ID)).not.toBeInTheDocument()
    })

    describe('WHEN the remove button is clicked', () => {
      it('THEN should clear the value and hide the input', async () => {
        await act(() => render(<Wrapper description="Existing" />))

        await userEvent.click(screen.getByTestId(REMOVE_TEST_ID))

        expect(formRef?.state.values.description).toBe('')
        expect(screen.queryByTestId(INPUT_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(SHOW_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a custom label', () => {
    it('THEN should use it instead of the default one', async () => {
      await act(() => render(<Wrapper description="Existing" label="Custom label" />))

      expect(screen.getByText('Custom label')).toBeInTheDocument()
      expect(screen.queryByText('text_629728388c4d2300e2d380f1')).not.toBeInTheDocument()
    })
  })
})
