import { z } from 'zod'

import { AdminDeactivationReasonEnum } from '~/generated/graphql'

import { isDeactivationReason } from './deactivationReasons'

// `Organization::DEACTIVATION_NOTE_MAX_LENGTH` in lago-api.
export const DEACTIVATION_NOTE_MAX_LENGTH = 400

const REQUIRED_MESSAGE = 'text_1771342994699klxu2paz7g8'

export const NOTE_REQUIRED_MESSAGE = 'A note is required for the other reason.'
export const NOTE_TOO_LONG_MESSAGE = `The note is limited to ${DEACTIVATION_NOTE_MAX_LENGTH} characters.`

const noteSchema = z.string().max(DEACTIVATION_NOTE_MAX_LENGTH, { message: NOTE_TOO_LONG_MESSAGE })

export const deactivateOrganizationSchema = z
  .object({
    reason: z
      .string({ error: REQUIRED_MESSAGE })
      .refine((value): boolean => isDeactivationReason(value), { message: REQUIRED_MESSAGE }),
    note: noteSchema,
  })
  .superRefine(({ reason, note }, ctx) => {
    if (reason === AdminDeactivationReasonEnum.Other && !note.trim()) {
      ctx.addIssue({ code: 'custom', message: NOTE_REQUIRED_MESSAGE, path: ['note'] })
    }
  })

export type DeactivateOrganizationFormValues = z.infer<typeof deactivateOrganizationSchema>

export const deactivateOrganizationDefaultValues: DeactivateOrganizationFormValues = {
  reason: '',
  note: '',
}

export const reactivateOrganizationSchema = z.object({ note: noteSchema })

export type ReactivateOrganizationFormValues = z.infer<typeof reactivateOrganizationSchema>

export const reactivateOrganizationDefaultValues: ReactivateOrganizationFormValues = { note: '' }

export const mapNoteToApi = (note: string): string | null => note.trim() || null
