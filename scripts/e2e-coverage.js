/* eslint-disable no-console */
// Usage:
//   node scripts/e2e-coverage.js summary <coverage.json>...             > cypress/coverage-baseline.json
//   node scripts/e2e-coverage.js check <baseline.json> <coverage.json>...
// Several coverage files (one per shard) are merged before summarizing.
import libCoverage from 'istanbul-lib-coverage'
import fs from 'node:fs'

const METRICS = ['lines', 'statements', 'functions', 'branches']
// Covered counts, not percentages: new untested code on main must not fail an unrelated
// e2e PR. Timing-dependent code (polling, retried attempts) moves a run by a few units.
const COVERED_DROP_TOLERANCE = 0.005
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

const listFiles = (output, title, fileDrops) => {
  if (!fileDrops.length) return

  output.push('', `### ${title} (${fileDrops.length})`, '')
  fileDrops
    .slice(0, MAX_LISTED_FILES)
    .forEach(({ file, before, now }) => output.push(`- \`${file}\`: ${before} -> ${now}`))
}

const check = (baselineFile, coverageFiles) => {
  const current = summarize(coverageFiles)
  const baseline = fs.existsSync(baselineFile) ? readJson(baselineFile) : undefined
  const output = ['## E2E coverage', '']

  if (!baseline) output.push(`No baseline at \`${baselineFile}\`: report only.`, '')

  const failedMetrics = METRICS.filter((metric) => {
    const before = baseline?.total[metric]

    return before && current.total[metric].covered < before.covered * (1 - COVERED_DROP_TOLERANCE)
  })

  output.push('| Metric | Baseline | Current |', '|---|---|---|')
  METRICS.forEach((metric) => {
    const before = baseline?.total[metric]

    output.push(
      `| ${metric} | ${before ? formatMetric(before) : '-'} | ${formatMetric(current.total[metric])} |`,
    )
  })

  // Pages are lazy-loaded: a page no spec opens leaves the totals entirely, so a lost
  // scenario shows up as a file that is no longer covered, not as a lower percentage.
  const fileDrops = Object.entries(baseline?.files ?? {})
    .filter(([file]) => fs.existsSync(file))
    .map(([file, before]) => ({ file, before, now: current.files[file] ?? 0 }))
    .filter(({ before, now }) => now < before)
  const uncoveredFiles = fileDrops.filter(({ now }) => now === 0)

  listFiles(output, 'Files no longer covered at all', uncoveredFiles)
  listFiles(
    output,
    'Files with fewer covered lines (report only)',
    fileDrops.filter(({ now }) => now > 0),
  )

  const failed = failedMetrics.length > 0 || uncoveredFiles.length > 0

  if (failed) {
    output.push(
      '',
      `**Failed:** ${[...failedMetrics, ...(uncoveredFiles.length ? ['files no longer covered'] : [])].join(', ')}.`,
      'Restore the lost scenarios, or refresh the baseline when the drop is intended:',
      '`node scripts/e2e-coverage.js summary coverage-e2e/*.json > cypress/coverage-baseline.json`',
    )
  }

  const report = output.join('\n')

  console.log(report)
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`)
  }

  return failed ? 1 : 0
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
