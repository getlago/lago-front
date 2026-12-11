/* eslint-disable no-console */
// Usage:
//   node scripts/e2e-coverage.js summary <coverage.json>...             > cypress/coverage-baseline.json
//   node scripts/e2e-coverage.js check <baseline.json> <coverage.json>...
// Several coverage files (one per shard) are merged before summarizing.
import libCoverage from 'istanbul-lib-coverage'
import fs from 'node:fs'

const METRICS = ['lines', 'statements', 'functions', 'branches']
// Timing-dependent code (polling, retried attempts) moves a run by a few hundredths.
const PCT_TOLERANCE = 0.5
const MAX_LISTED_FILES = 30

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

const summarize = (coverageFiles) => {
  const coverageMap = libCoverage.createCoverageMap({})

  coverageFiles.forEach((file) => coverageMap.merge(readJson(file)))

  const totals = coverageMap.getCoverageSummary().toJSON()
  const files = Object.fromEntries(
    coverageMap
      .files()
      .toSorted()
      .map((file) => [file, coverageMap.fileCoverageFor(file).toSummary().lines.covered]),
  )

  return {
    total: Object.fromEntries(
      METRICS.map((metric) => {
        const { covered, total, pct } = totals[metric]

        return [metric, { covered, total, pct }]
      }),
    ),
    files,
  }
}

const formatMetric = ({ covered, total, pct }) => `${pct}% (${covered}/${total})`

const check = (baselineFile, coverageFiles) => {
  const current = summarize(coverageFiles)
  const output = ['## E2E coverage', '']

  if (!fs.existsSync(baselineFile)) {
    output.push(`No baseline at \`${baselineFile}\`: report only.`, '')
  }

  const baseline = fs.existsSync(baselineFile) ? readJson(baselineFile) : undefined
  const failedMetrics = []

  output.push('| Metric | Baseline | Current |', '|---|---|---|')
  METRICS.forEach((metric) => {
    const now = current.total[metric]
    const before = baseline?.total[metric]

    if (before && now.pct < before.pct - PCT_TOLERANCE) failedMetrics.push(metric)

    output.push(`| ${metric} | ${before ? formatMetric(before) : '-'} | ${formatMetric(now)} |`)
  })

  const lostFiles = Object.entries(baseline?.files ?? {})
    .map(([file, coveredLines]) => [file, coveredLines, current.files[file] ?? 0])
    .filter(([, before, now]) => now < before)

  if (lostFiles.length) {
    output.push(
      '',
      `### Files with fewer covered lines than the baseline (${lostFiles.length})`,
      '',
    )
    lostFiles
      .slice(0, MAX_LISTED_FILES)
      .forEach(([file, before, now]) => output.push(`- \`${file}\`: ${before} -> ${now}`))
  }

  if (failedMetrics.length) {
    output.push(
      '',
      `**Failed:** ${failedMetrics.join(', ')} dropped more than ${PCT_TOLERANCE} points below the baseline.`,
      'Restore the lost scenarios, or refresh the baseline when the drop is intended:',
      '`node scripts/e2e-coverage.js summary coverage-e2e/*.json > cypress/coverage-baseline.json`',
    )
  }

  const report = output.join('\n')

  console.log(report)
  if (process.env.GITHUB_STEP_SUMMARY)
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`)

  return failedMetrics.length ? 1 : 0
}

const [command, ...args] = process.argv.slice(2)

if (command === 'summary' && args.length) {
  console.log(JSON.stringify(summarize(args), null, 2))
} else if (command === 'check' && args.length >= 2) {
  process.exit(check(args[0], args.slice(1)))
} else {
  console.error(
    'Usage: e2e-coverage.js summary <coverage.json>... | check <baseline.json> <coverage.json>...',
  )
  process.exit(1)
}
