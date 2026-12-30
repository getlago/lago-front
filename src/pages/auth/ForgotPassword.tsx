import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useState } from 'react'

import { Alert } from '~/components/designSystem/Alert'
import { ButtonLink } from '~/components/designSystem/ButtonLink'
import { LOGIN_ROUTE } from '~/core/router'
import { getRecaptchaToken } from '~/core/utils/recaptcha'
import { LagoApiError, useCreatePasswordResetMutation } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { useAppDocumentTitle } from '~/hooks/useAppDocumentTitle'
import { Card, Page, StyledLogo, Subtitle, Title } from '~/styles/auth'

import { RecaptchaNotice } from './common/RecaptchaNotice'
import { useRecaptcha } from './common/useRecaptcha'
import {
  forgotPasswordDefaultValues,
  forgotPasswordValidationSchema,
} from './forgotPasswordForm/validationSchema'

export const FORGOT_PASSWORD_SUBMIT_BUTTON_TEST_ID = 'forgot-password-submit-button'
export const FORGOT_PASSWORD_BACK_TO_LOGIN_TEST_ID = 'forgot-password-back-to-login'

const GENERIC_ERROR = 'text_1793898059309m0mmb7g8tw4'

const ERRORS: Record<string, string> = {
  [LagoApiError.NotFound]: 'text_642707b0da1753a9bb6672ac',
  [LagoApiError.CaptchaFailed]: 'text_1793903925179h1k5w55ih95',
  [LagoApiError.CaptchaUnavailable]: GENERIC_ERROR,
  [LagoApiError.TooManyRequests]: 'text_1793898059309ltbe60gt6pd',
}

// The translation key for the general error message to show for an API error code, if any
export const getForgotPasswordError = (code: unknown): string | undefined => {
  if (typeof code !== 'string') return undefined

  return ERRORS[code]
}

// Builds the createPasswordReset input, including the reCAPTCHA token for the password_reset action.
// The token is null without a site key: self-hosted APIs have no reCAPTCHA key and ignore it.
export const buildPasswordResetVariables = async (email: string) => ({
  input: {
    email,
    captchaToken: await getRecaptchaToken('password_reset'),
  },
})

gql`
  mutation createPasswordReset($input: CreatePasswordResetInput!) {
    createPasswordReset(input: $input) {
      id
    }
  }
`

const ForgotPassword = () => {
  const { translate } = useInternationalization()
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false)
  const [formError, setFormError] = useState<string>()

  useAppDocumentTitle([
    translate(hasSubmitted ? 'text_642707b0da1753a9bb66728e' : 'text_642707b0da1753a9bb66728c'),
  ])

  // Loads reCAPTCHA only when this install has a site key (Lago Cloud), and only while the page is open
  useRecaptcha()

  const [createPasswordReset] = useCreatePasswordResetMutation({
    context: {
      silentErrorCodes: [
        LagoApiError.NotFound,
        LagoApiError.CaptchaFailed,
        LagoApiError.CaptchaUnavailable,
        LagoApiError.TooManyRequests,
      ],
    },
    onCompleted(data) {
      if (data && data.createPasswordReset) {
        setHasSubmitted(true)
      }
    },
  })

  const form = useAppForm({
    defaultValues: forgotPasswordDefaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: forgotPasswordValidationSchema,
    },
    onSubmit: async ({ value }) => {
      // A retryable API error (captcha_failed/unavailable, too_many_requests) is shown as a general error, not an
      // email-field error: a field error turns canSubmit false and disables the button, blocking the retry the copy invites.
      setFormError(undefined)

      const answer = await createPasswordReset({
        variables: await buildPasswordResetVariables(value.email),
      })

      const error = getForgotPasswordError(answer.errors?.[0]?.extensions?.code)

      if (error) {
        setFormError(translate(error))
      }
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    form.handleSubmit()
  }

  return (
    <Page>
      <Card>
        <StyledLogo height={24} />
        {hasSubmitted ? (
          <>
            <Title>{translate('text_642707b0da1753a9bb66728e')}</Title>
            <Subtitle>{translate('text_642707b0da1753a9bb667298')}</Subtitle>
            <ButtonLink
              type="button"
              to={LOGIN_ROUTE}
              data-test={FORGOT_PASSWORD_BACK_TO_LOGIN_TEST_ID}
              buttonProps={{ size: 'large', fullWidth: true, variant: 'secondary' }}
            >
              {translate('text_642707b0da1753a9bb6672a1')}
            </ButtonLink>
          </>
        ) : (
          <>
            <Title>{translate('text_642707b0da1753a9bb66728c')}</Title>
            <Subtitle>{translate('text_642707b0da1753a9bb667296')}</Subtitle>
            {formError && (
              <Alert className="mb-8" type="danger" data-test="forgot-password-error">
                {formError}
              </Alert>
            )}
            <form onSubmit={handleSubmit}>
              <form.AppField name="email">
                {(field) => (
                  <field.TextInputField
                    className="mb-8"
                    beforeChangeFormatter={['lowercase']}
                    label={translate('text_62a99ba2af7535cefacab4aa')}
                    placeholder={translate('text_62a99ba2af7535cefacab4bf')}
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                  />
                )}
              </form.AppField>

              <form.AppForm>
                <form.SubmitButton
                  dataTest={FORGOT_PASSWORD_SUBMIT_BUTTON_TEST_ID}
                  size="large"
                  fullWidth
                >
                  {translate('text_642707b0da1753a9bb6672b2')}
                </form.SubmitButton>
              </form.AppForm>
            </form>
            <RecaptchaNotice />
          </>
        )}
      </Card>
    </Page>
  )
}

export default ForgotPassword
