import { gql, useApolloClient } from '@apollo/client'
import { act, renderHook } from '@testing-library/react'

import { EditCreditNoteDocument } from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { useEditCreditNote } from '../useEditCreditNote'

const renderUseEditCreditNote = () => {
  return renderHook(() => useEditCreditNote(), {
    wrapper: ({ children }) => <AllTheProviders>{children}</AllTheProviders>,
  })
}

describe('useEditCreditNote', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('initial state', () => {
    it('returns updateCreditNote function', () => {
      const { result } = renderUseEditCreditNote()

      expect(result.current).toHaveProperty('updateCreditNote')
      expect(typeof result.current.updateCreditNote).toBe('function')
    })

    it('returns isUpdatingCreditNote boolean', () => {
      const { result } = renderUseEditCreditNote()

      expect(result.current).toHaveProperty('isUpdatingCreditNote')
      expect(typeof result.current.isUpdatingCreditNote).toBe('boolean')
    })

    it('has isUpdatingCreditNote initially set to false', () => {
      const { result } = renderUseEditCreditNote()

      expect(result.current.isUpdatingCreditNote).toBe(false)
    })
  })

  describe('return type', () => {
    it('returns the correct shape', () => {
      const { result } = renderUseEditCreditNote()

      const returnValue = result.current

      expect(Object.keys(returnValue)).toEqual(['updateCreditNote', 'isUpdatingCreditNote'])
    })
  })

  describe('GIVEN a credit note already in the cache', () => {
    describe('WHEN the update resolves', () => {
      it('THEN should have replaced its cached metadata without a refetch', async () => {
        const input = { id: 'credit-note-123', metadata: [{ key: 'new_key', value: 'new_value' }] }
        const cachedCreditNote = {
          id: 'CreditNote:credit-note-123',
          fragment: gql`
            fragment CachedCreditNoteMetadata on CreditNote {
              id
              metadata {
                key
                value
              }
            }
          `,
        }
        const mocks: TestMocksType = [
          {
            request: { query: EditCreditNoteDocument, variables: { input } },
            result: {
              data: {
                updateCreditNote: {
                  __typename: 'CreditNote',
                  id: input.id,
                  metadata: [{ __typename: 'ItemMetadata', key: 'new_key', value: 'new_value' }],
                },
              },
            },
          },
        ]

        const { result } = renderHook(
          () => ({ client: useApolloClient(), ...useEditCreditNote() }),
          {
            wrapper: ({ children }) => (
              <AllTheProviders mocks={mocks} forceTypenames>
                {children}
              </AllTheProviders>
            ),
          },
        )

        act(() => {
          result.current.client.writeFragment({
            ...cachedCreditNote,
            data: {
              __typename: 'CreditNote',
              id: input.id,
              metadata: [{ __typename: 'ItemMetadata', key: 'old_key', value: 'old_value' }],
            },
          })
        })

        await act(async () => {
          await result.current.updateCreditNote({ variables: { input } })
        })

        expect(result.current.client.readFragment(cachedCreditNote)).toMatchObject({
          metadata: [{ key: 'new_key', value: 'new_value' }],
        })
      })
    })
  })
})
