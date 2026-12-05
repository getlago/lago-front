import { FetchResult, gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'
import { generatePath, useParams } from 'react-router'
import { z } from 'zod'

import { useCreateMore } from '~/components/drawers/createMore/useCreateMore'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { FeatureDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { FEATURE_DETAILS_ROUTE, useNavigate } from '~/core/router'
import { prependOrgSlug } from '~/core/router/utils/prependOrgSlug'
import { escapeDoubleQuotes } from '~/core/utils/escapeDoubleQuotes'
import {
  FeatureForFeatureDrawerFragment,
  LagoApiError,
  PrivilegeValueTypeEnum,
  UpdatePrivilegeInput,
  useCreateFeatureDrawerMutation,
  useUpdateFeatureDrawerMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  FEATURE_DRAWER_FORM_ID,
  FEATURE_DRAWER_SUBMIT_TEST_ID,
  FEATURE_FORM_DEFAULTS,
  FeatureFormValues,
} from './constants'
import { FeatureDrawerContent } from './FeatureDrawerContent'

gql`
  fragment FeatureForFeatureDrawer on FeatureObject {
    id
    name
    code
    description
    privileges {
      id
      code
      name
      valueType
      config {
        selectOptions
      }
    }
  }

  mutation createFeatureDrawer($input: CreateFeatureInput!) {
    createFeature(input: $input) {
      id
      ...FeatureForFeatureDrawer
    }
  }

  mutation updateFeatureDrawer($input: UpdateFeatureInput!) {
    updateFeature(input: $input) {
      id
      ...FeatureForFeatureDrawer
    }
  }
`

const featureDrawerSchema = z.object({
  name: z.string(),
  code: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  description: z.string(),
})

const mapFeatureToFormValues = (feature: FeatureForFeatureDrawerFragment): FeatureFormValues => ({
  name: feature.name || '',
  code: feature.code,
  description: feature.description || '',
})

const mapPrivilegesToUpdateInput = (
  privileges: FeatureForFeatureDrawerFragment['privileges'],
): Array<UpdatePrivilegeInput> =>
  privileges.map(({ name, code, valueType, config }) => ({
    name,
    code,
    valueType,
    config: valueType === PrivilegeValueTypeEnum.Select ? config : undefined,
  }))

type FeatureFormSuccess = {
  feature: FeatureForFeatureDrawerFragment
  wasEdit: boolean
}

const useFeatureForm = ({ onSuccess }: { onSuccess: (result: FeatureFormSuccess) => void }) => {
  const editedFeatureRef = useRef<FeatureForFeatureDrawerFragment | undefined>(undefined)

  const [createFeature] = useCreateFeatureDrawerMutation({
    context: { silentErrorCodes: [LagoApiError.UnprocessableEntity] },
    refetchQueries: ['getFeaturesList'],
  })
  const [updateFeature] = useUpdateFeatureDrawerMutation({
    context: { silentErrorCodes: [LagoApiError.UnprocessableEntity] },
  })

  const form = useAppForm({
    defaultValues: FEATURE_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: featureDrawerSchema,
    },
    onSubmit: async ({ value, formApi }) => {
      const editedFeature = editedFeatureRef.current

      let feature: FeatureForFeatureDrawerFragment | null | undefined
      let errors: FetchResult['errors']

      if (editedFeature) {
        const result = await updateFeature({
          variables: {
            input: {
              id: editedFeature.id,
              name: value.name,
              description: value.description || null,
              // `privileges` is a required replace-whole-array field this drawer never
              // edits, so the existing ones are resent unchanged rather than wiped.
              privileges: mapPrivilegesToUpdateInput(editedFeature.privileges),
            },
          },
        })

        feature = result.data?.updateFeature
        errors = result.errors
      } else {
        const result = await createFeature({
          variables: {
            input: {
              name: value.name,
              code: value.code,
              description: value.description || undefined,
              // Required by the schema even though this drawer never sends any.
              privileges: [],
            },
          },
        })

        feature = result.data?.createFeature
        errors = result.errors
      }

      if (hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
        applyExistingCodeError(formApi)
        return
      }

      if (errors?.length) {
        addToast({ severity: 'danger', translateKey: 'text_1788957148209uhcnfxybu4e' })
        return
      }

      if (feature) {
        onSuccess({ feature, wasEdit: !!editedFeature })
      }
    },
  })

  const resetForm = (feature?: FeatureForFeatureDrawerFragment): void => {
    editedFeatureRef.current = feature

    form.reset(feature ? mapFeatureToFormValues(feature) : FEATURE_FORM_DEFAULTS, {
      keepDefaultValues: true,
    })
  }

  return { form, resetForm }
}

type OpenFeatureDrawerArgs = {
  feature?: FeatureForFeatureDrawerFragment
}

type UseFeatureDrawerReturn = {
  openDrawer: (args?: OpenFeatureDrawerArgs) => void
}

// Dual-mode: `openDrawer()` creates, `openDrawer({ feature })` edits. Only create mode
// carries the "Create more" toggle (an edit always closes the drawer on save).
export const useFeatureDrawer = (): UseFeatureDrawerReturn => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const { organizationSlug } = useParams()
  const drawer = useFormDrawer()
  const { createMoreControl, isCreateMoreEnabled, resetCreateMore, resetSignal, notifyReset } =
    useCreateMore()

  const { form, resetForm } = useFeatureForm({
    onSuccess: ({ feature, wasEdit }) => {
      if (wasEdit) {
        drawer.close()
        addToast({
          severity: 'success',
          translateKey: 'text_1752692673069jy6jh9qsq5q',
        })
        return
      }

      const featureDetailsPath = generatePath(FEATURE_DETAILS_ROUTE, {
        featureId: feature.id,
        tab: FeatureDetailsTabsOptionsEnum.overview,
      })

      if (isCreateMoreEnabled()) {
        resetForm()
        notifyReset()
        // The drawer renders outside the matched-route context, so the router Link in
        // the toast cannot auto-prepend the org slug; bake it in here.
        addToast({
          severity: 'success',
          message: translate('text_17964092268402v6fcv5tt7r', {
            featureName: escapeDoubleQuotes(feature.name || feature.code),
            featureUrl: prependOrgSlug(featureDetailsPath, organizationSlug),
          }),
        })
        return
      }

      drawer.close()
      navigate(featureDetailsPath)
      addToast({
        severity: 'success',
        translateKey: 'text_1752692673069avy1qgb1ut9',
      })
    },
  })

  const openDrawer = ({ feature }: OpenFeatureDrawerArgs = {}): void => {
    resetCreateMore()
    resetForm(feature)

    void drawer.open({
      title: translate(feature ? 'text_1796409226840xs8zn0l7ce3' : 'text_1752693359315fi592i0bpyz'),
      form: { id: FEATURE_DRAWER_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      secondaryAction: feature ? undefined : createMoreControl,
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={FEATURE_DRAWER_SUBMIT_TEST_ID}>
            {translate(feature ? 'text_17295436903260tlyb1gp1i7' : 'text_1752693359315fi592i0bpyz')}
          </form.SubmitButton>
        </form.AppForm>
      ),
      children: <FeatureDrawerContent form={form} isEdit={!!feature} resetSignal={resetSignal} />,
    })
  }

  return { openDrawer }
}
