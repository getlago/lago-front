import libCoverage, { type CoverageMapData } from 'istanbul-lib-coverage'

type InstrumentedWindow = Cypress.AUTWindow & { __coverage__?: CoverageMapData }

// An exported call, not a side-effect import: `sideEffects: false` in package.json
// lets the spec bundler drop a bare `import './coverage'`.
export const collectAppCoverage = (): void => {
  // Each page load owns a fresh `__coverage__`: merge it when the page goes away, so
  // a window's counters are added exactly once, then ship one map per spec.
  const specCoverage = libCoverage.createCoverageMap({})
  let currentWindowCoverage: CoverageMapData | undefined

  const flushCurrentWindow = (): void => {
    if (!currentWindowCoverage) return

    specCoverage.merge(currentWindowCoverage)
    currentWindowCoverage = undefined
  }

  Cypress.on('window:load', (win) => {
    flushCurrentWindow()
    currentWindowCoverage = (win as InstrumentedWindow).__coverage__
  })

  Cypress.on('window:before:unload', flushCurrentWindow)

  after(() => {
    flushCurrentWindow()

    if (!specCoverage.files().length) return

    cy.task('e2eCoverageMerge', specCoverage.toJSON(), { log: false })
  })
}
