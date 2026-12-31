import { gql } from '@apollo/client'

export const typeDefs = gql`
  enum LagoApiError {
    internal_error
    unauthorized
    forbidden
    contract_not_live
    contract_not_active
    organization_inactive
    organization_pending_deletion
    deletion_request_not_failed
    deletion_request_on_hold
    feature_unavailable
    production_is_a_sandbox
    production_already_has_sandbox
    sandbox_already_linked
    sandbox_has_sandbox
    sandbox_is_self_serve
    sandbox_has_sso_integration
    sandbox_has_extra_premium_integrations
    sandbox_has_extra_feature_flags
    sandbox_has_mainnet_x402_connection
    sandbox_has_stricter_authentication
    sandbox_has_pending_invites
    sandbox_has_other_members
    sandbox_has_other_roles
    sandbox_has_other_member_roles
    sandbox_managed_by_production
    sandbox_has_live_payment_provider
    sandbox_requires_test_credentials
    not_served_by_production
    payment_provider_unavailable_in_sandbox
    unavailable_in_sandbox
    lock_acquisition_failed
    cannot_link_organization_to_itself
    not_found
    unprocessable_entity
    realm_id_changed
    premium_integration_missing
    agent_storefront_has_enrolled_agents
    payment_provider_used_by_agent_storefront
    plan_sold_by_agent_storefront
    export_expired
    export_unavailable
    sandbox_cannot_be_deactivated
    organization_already_deactivated
    organization_not_deactivated

    # Authentication & authentication errors
    token_encoding_error
    expired_jwt_token
    token_expired
    incorrect_login_or_password
    not_organization_member
    login_method_not_authorized

    # Validation errors
    alert_already_exists
    attached_to_plan_or_subscription
    coupon_is_not_reusable
    is_succeeded
    currencies_does_not_match
    does_not_match_item_amounts
    duplicate_threshold_codes
    duplicate_threshold_values
    email_already_used
    events_targeting_wallets_disabled
    invalid_status
    invite_already_exists
    invite_email_mistmatch
    invite_not_found
    invoices_have_different_billing_entities
    invoices_have_different_currencies
    invoices_not_overdue
    invoices_not_ready_for_payment_processing
    no_active_subscription
    not_voidable
    payment_processor_is_currently_handling_payment
    payment_provider_not_found
    plan_not_usage_only
    plan_overlapping
    plan_locked
    currency_does_not_match
    amount_below_minimum
    amount_above_maximum
    wallet_refresh_unavailable
    product_already_priced
    product_filter_already_priced
    product_not_priced
    product_filter_not_priced
    product_required_for_units
    recurring_not_supported
    recurring_value_is_negative
    triggered_is_mandatory
    url_is_invalid
    user_already_exists
    user_does_not_exist
    value_already_exist
    value_already_exists
    value_does_not_match
    value_is_duplicated
    value_is_invalid
    value_is_mandatory
    value_is_out_of_range
    value_is_too_long
    invalid_characters
    last_admin

    # Object not found
    missing_payment_provider_customer
    plan_not_found
    product_not_found
    product_filter_not_found

    # Self-serve signup errors
    self_serve_disabled
    signup_disabled
    too_many_requests
    lock_acquisition_failed
    captcha_failed
    captcha_unavailable
    resend_too_soon
    resend_limit_reached
    signup_resend_exhausted
    signup_expired
    email_already_verified
    signup_secret_expired
    signup_token_expired
    signup_token_replaced
    signup_token_locked
    password_required
    incorrect_password
    user_not_eligible

    # SSO errors
    invalid_google_code
    invalid_google_token
    invalid_google_state
    company_google_account_required
    google_auth_missing_setup
    google_login_method_not_authorized
    domain_not_configured
    okta_login_method_not_authorized
    okta_userinfo_error
    entra_id_login_method_not_authorized
    entra_id_userinfo_error

    # Anrok errors
    currencyCodeNotSupported
    customerAddressCountryNotSupported
    customerAddressCouldNotResolve
    productExternalIdUnknown

    # Avalara errors
    InvalidEnumValue
    MissingAddress
    NotEnoughAddressesInfo
    InvalidAddress
    InvalidPostalCode
    AddressLocationNotFound
    TaxCodeAssociatedWithItemCodeNotFound
    EntityNotFoundError

    # Fonoa errors
    invalid_api_key
    fonoa_tax_codes_not_configured
    too_many_provider_requests
  }

  enum ApiKeysPermissionsEnum {
    activity_log
    add_on
    alert
    analytic
    api_log
    applied_coupon
    attributed_usage
    billable_metric
    billing_entity
    contract
    contract_rate_card
    contract_wallet
    coupon
    credit_note
    customer
    customer_usage
    event
    feature
    fee
    invoice
    invoice_custom_section
    lifetime_usage
    organization
    payment
    payment_receipt
    payment_request
    payment_method
    plan
    plan_rate_card
    plan_wallet
    product
    product_category
    rate_card
    security_log
    subscription
    tax
    wallet
    wallet_transaction
    webhook_endpoint
    webhook_jwt_public_key
  }
`

export const resolvers = {}
