export const FEATURE_DRAWER_FORM_ID = 'feature-drawer-form'

export const FEATURE_DRAWER_SUBMIT_TEST_ID = 'feature-drawer-submit'
export const FEATURE_DRAWER_CODE_TEST_ID = 'feature-drawer-code'
export const FEATURE_DRAWER_REMOVE_DESCRIPTION_TEST_ID = 'feature-drawer-remove-description'
export const FEATURE_DRAWER_SHOW_DESCRIPTION_TEST_ID = 'feature-drawer-show-description'

export type FeatureFormValues = {
  name: string
  code: string
  description: string
}

export const FEATURE_FORM_DEFAULTS: FeatureFormValues = {
  name: '',
  code: '',
  description: '',
}
