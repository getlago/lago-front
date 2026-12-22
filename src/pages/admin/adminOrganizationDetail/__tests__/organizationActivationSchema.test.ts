import { AdminDeactivationReasonEnum } from '~/generated/graphql'

import {
  deactivateOrganizationSchema,
  DEACTIVATION_NOTE_MAX_LENGTH,
  mapNoteToApi,
  NOTE_REQUIRED_MESSAGE,
  NOTE_TOO_LONG_MESSAGE,
  reactivateOrganizationSchema,
  REACTIVATION_NOTE_REQUIRED_MESSAGE,
} from '../organizationActivationSchema'

const getMessages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((issue) => issue.message) ?? []

describe('organizationActivationSchema', () => {
  describe('deactivateOrganizationSchema', () => {
    it('accepts a reason without a note', () => {
      expect(
        deactivateOrganizationSchema.safeParse({
          reason: AdminDeactivationReasonEnum.PaymentOverdue,
          note: '',
        }).success,
      ).toBe(true)
    })

    it.each(['', 'not_a_reason'])('refuses the reason %p', (reason) => {
      expect(deactivateOrganizationSchema.safeParse({ reason, note: '' }).success).toBe(false)
    })

    it('requires a note for the other reason, ignoring blanks', () => {
      const result = deactivateOrganizationSchema.safeParse({
        reason: AdminDeactivationReasonEnum.Other,
        note: '   ',
      })

      expect(getMessages(result)).toEqual([NOTE_REQUIRED_MESSAGE])
    })

    it('caps the note length', () => {
      const result = deactivateOrganizationSchema.safeParse({
        reason: AdminDeactivationReasonEnum.Fraud,
        note: 'a'.repeat(DEACTIVATION_NOTE_MAX_LENGTH + 1),
      })

      expect(getMessages(result)).toEqual([NOTE_TOO_LONG_MESSAGE])
    })
  })

  describe('reactivateOrganizationSchema', () => {
    it('accepts a note', () => {
      expect(reactivateOrganizationSchema.safeParse({ note: 'Bill paid' }).success).toBe(true)
    })

    it.each(['', '   '])('requires a note, refusing %p', (note) => {
      expect(getMessages(reactivateOrganizationSchema.safeParse({ note }))).toEqual([
        REACTIVATION_NOTE_REQUIRED_MESSAGE,
      ])
    })

    it('caps the note length', () => {
      const result = reactivateOrganizationSchema.safeParse({
        note: 'a'.repeat(DEACTIVATION_NOTE_MAX_LENGTH + 1),
      })

      expect(getMessages(result)).toEqual([NOTE_TOO_LONG_MESSAGE])
    })
  })

  describe('mapNoteToApi', () => {
    it('trims the note and sends null when it is blank', () => {
      expect(mapNoteToApi('  Bill paid ')).toBe('Bill paid')
      expect(mapNoteToApi('   ')).toBeNull()
    })
  })
})
