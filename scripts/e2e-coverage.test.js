import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { registerE2eCoverage } from '../cypress/coverageTasks.js'

const SCRIPT = fileURLToPath(new URL('./e2e-coverage.js', import.meta.url))
const STATEMENTS = 1000

const fileCoverage = (filePath, coveredStatements) => ({
  path: filePath,
  statementMap: Object.fromEntries(
    Array.from({ length: STATEMENTS }, (_, i) => [
      i,
      { start: { line: i + 1, column: 0 }, end: { line: i + 1, column: 5 } },
    ]),
  ),
  fnMap: {},
  branchMap: {},
  s: Object.fromEntries(
    Array.from({ length: STATEMENTS }, (_, i) => [i, i < coveredStatements ? 1 : 0]),
  ),
  f: {},
  b: {},
})

const coverageMap = (coveredByFile) =>
  Object.fromEntries(
    Object.entries(coveredByFile).map(([file, covered]) => [file, fileCoverage(file, covered)]),
  )

describe('scripts/e2e-coverage.js', () => {
  let workdir

  const writeJson = (name, data) => {
    const file = path.join(workdir, name)

    fs.writeFileSync(file, JSON.stringify(data))

    return file
  }

  const run = (...args) => spawnSync('node', [SCRIPT, ...args], { cwd: workdir, encoding: 'utf8' })

  const writeBaseline = (coveredByFile) => {
    const result = run('summary', writeJson('baseline-run.json', coverageMap(coveredByFile)))

    assert.equal(result.status, 0, result.stderr)

    return writeJson('baseline.json', JSON.parse(result.stdout))
  }

  beforeEach(() => {
    workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-coverage-'))
    fs.mkdirSync(path.join(workdir, 'src'))
    ;['src/a.ts', 'src/b.ts'].forEach((file) => fs.writeFileSync(path.join(workdir, file), ''))
  })

  afterEach(() => {
    fs.rmSync(workdir, { recursive: true, force: true })
  })

  it('GIVEN no baseline WHEN checking THEN it reports and passes', () => {
    const result = run(
      'check',
      'missing.json',
      writeJson('run.json', coverageMap({ 'src/a.ts': 10 })),
    )

    assert.equal(result.status, 0)
    assert.match(result.stdout, /report only/)
  })

  it('GIVEN a drop within the tolerance WHEN checking THEN it passes', () => {
    const baseline = writeBaseline({ 'src/a.ts': 800, 'src/b.ts': 400 })
    const result = run(
      'check',
      baseline,
      writeJson('run.json', coverageMap({ 'src/a.ts': 799, 'src/b.ts': 400 })),
    )

    assert.equal(result.status, 0, result.stdout)
  })

  it('GIVEN covered counts dropping past the tolerance WHEN checking THEN it fails', () => {
    const baseline = writeBaseline({ 'src/a.ts': 800, 'src/b.ts': 400 })
    const result = run(
      'check',
      baseline,
      writeJson('run.json', coverageMap({ 'src/a.ts': 700, 'src/b.ts': 400 })),
    )

    assert.equal(result.status, 1)
    assert.match(result.stdout, /Failed:\*\* lines, statements/)
  })

  // A lazy-loaded page no spec visits leaves the totals: the percentage alone would rise.
  it('GIVEN a baseline file no longer covered WHEN totals still rise THEN it fails', () => {
    const baseline = writeBaseline({ 'src/a.ts': 500, 'src/b.ts': 10 })
    const result = run('check', baseline, writeJson('run.json', coverageMap({ 'src/a.ts': 600 })))

    assert.equal(result.status, 1)
    assert.match(result.stdout, /Files no longer covered at all \(1\)/)
    assert.match(result.stdout, /`src\/b.ts`: 10 -> 0/)
  })

  it('GIVEN a baseline file deleted from the repo WHEN checking THEN it is not a lost file', () => {
    const baseline = writeBaseline({ 'src/a.ts': 800, 'src/gone.ts': 1 })
    const result = run('check', baseline, writeJson('run.json', coverageMap({ 'src/a.ts': 800 })))

    assert.equal(result.status, 0, result.stdout)
    assert.doesNotMatch(result.stdout, /gone\.ts/)
  })

  it('GIVEN one coverage file per shard WHEN checking THEN they are merged first', () => {
    const baseline = writeBaseline({ 'src/a.ts': 800, 'src/b.ts': 400 })
    const result = run(
      'check',
      baseline,
      writeJson('shard-1.json', coverageMap({ 'src/a.ts': 800 })),
      writeJson('shard-2.json', coverageMap({ 'src/b.ts': 400 })),
    )

    assert.equal(result.status, 0, result.stdout)
  })
})

describe('cypress/coverageTasks.js', () => {
  it('GIVEN per-spec coverage keyed by Docker paths WHEN the run ends THEN it writes one map keyed by src/ paths', async () => {
    const handlers = {}
    const on = (event, handler) => {
      handlers[event] = handler
    }
    const outputFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-task-')), 'out.json')

    registerE2eCoverage(on, outputFile)
    handlers.task.e2eCoverageMerge(coverageMap({ '/app/src/a.ts': 1 }))
    handlers.task.e2eCoverageMerge(coverageMap({ '/app/src/a.ts': 2 }))
    await handlers['after:run']()

    const written = JSON.parse(fs.readFileSync(outputFile, 'utf8'))

    assert.deepEqual(Object.keys(written), ['src/a.ts'])
    assert.equal(written['src/a.ts'].path, 'src/a.ts')
    assert.equal(written['src/a.ts'].s[0], 2)
    assert.equal(written['src/a.ts'].s[1], 1)
  })

  it('GIVEN no instrumented spec WHEN the run ends THEN it writes nothing', async () => {
    const handlers = {}
    const outputFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-task-')), 'out.json')

    registerE2eCoverage((event, handler) => {
      handlers[event] = handler
    }, outputFile)
    await handlers['after:run']()

    assert.equal(fs.existsSync(outputFile), false)
  })

  it('GIVEN coverage of compiled code WHEN the run ends THEN positions point at the source lines', async () => {
    const handlers = {}
    const outputFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-task-')), 'out.json')
    const compiled = {
      ...fileCoverage('/app/src/a.ts', 1),
      statementMap: { 0: { start: { line: 1, column: 0 }, end: { line: 1, column: 5 } } },
      s: { 0: 1 },
      // Compiled line 1, columns 0 and 5, come from source line 3.
      inputSourceMap: {
        version: 3,
        sources: ['/app/src/a.ts'],
        names: [],
        mappings: 'AAEA,KAAK',
      },
    }

    registerE2eCoverage((event, handler) => {
      handlers[event] = handler
    }, outputFile)
    handlers.task.e2eCoverageMerge({ '/app/src/a.ts': compiled })
    await handlers['after:run']()

    const written = JSON.parse(fs.readFileSync(outputFile, 'utf8'))

    assert.deepEqual(Object.keys(written), ['src/a.ts'])
    assert.equal(written['src/a.ts'].statementMap[0].start.line, 3)
    assert.equal(written['src/a.ts'].s[0], 1)
  })
})
