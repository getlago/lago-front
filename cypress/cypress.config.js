import { defineConfig } from 'cypress'
import onProxy from 'cypress-on-fix'
import cypressSplit from 'cypress-split'
import vitePreprocessor from 'cypress-vite'
import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { registerE2eCoverage } from './coverageTasks.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Lives in the config process, so every spec of one `cypress run` reads the same shared org.
let sharedOrg = null

dotenv.config({ path: '../.env' })

export default defineConfig({
  projectId: 'u863yi',
  retries: { runMode: 0, openMode: 0 },
  expose: {
    apiUrl: process.env.API_URL,
  },
  e2e: {
    baseUrl: process.env.CYPRESS_APP_URL,
    experimentalRunAllSpecs: true,
    setupNodeEvents(cypressOn, config) {
      // Cypress keeps only the last handler of an event: cypress-split and the coverage
      // writer both listen to `after:run`, and the video cleanup to `after:spec`.
      const on = onProxy(cypressOn)

      on('file:preprocessor', vitePreprocessor(path.resolve(__dirname, 'vite.config.ts')))
      registerE2eCoverage(on, path.resolve(__dirname, '../coverage-e2e/coverage.json'))
      on('task', {
        getSharedOrg: () => sharedOrg,
        setSharedOrg: (org) => {
          sharedOrg = org

          return null
        },
      })
      on('after:spec', (_spec, results) => {
        if (results && results.video) {
          // Do we have failures for any retry attempts?
          const failures = results.tests.some((test) =>
            test.attempts.some((attempt) => attempt.state === 'failed'),
          )
          if (!failures) {
            // delete the video if the spec passed and no tests retried
            fs.unlinkSync(results.video)
          }
        }
      })
      // Splits only when SPLIT and SPLIT_INDEX1 are set, as on the CI shards.
      cypressSplit(on, config)

      // cypress-split runs a placeholder spec, and passes, when a shard gets no spec.
      if (process.env.SPLIT && !Array.isArray(config.specPattern)) {
        throw new Error(`Shard ${process.env.SPLIT_INDEX1}/${process.env.SPLIT} got no spec to run`)
      }

      return config
    },
  },
})
