// apollo-upload-client >= 18 is ESM-only and deep-imports @apollo/client's ESM internals,
// which Jest cannot mix with the CJS @apollo/client bundle. Without files it behaves like createHttpLink.
const { createHttpLink } = require('@apollo/client')

// Resolve `fetch` per request like apollo-upload-client does: jsdom has none at link creation.
module.exports = (options) => createHttpLink({ fetch: (...args) => fetch(...args), ...options })
