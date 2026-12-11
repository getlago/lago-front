import libCoverage from 'istanbul-lib-coverage'
import { createSourceMapStore } from 'istanbul-lib-source-maps'
import fs from 'node:fs'
import path from 'node:path'

// The bundle is built in Docker under `/app`: key files by their `src/` path so the
// report compares across machines.
const toRepoPath = (filePath) => filePath.replace(/^.*?\/(src\/.*)$/, '$1')

const normalize = (coverageMapData) =>
  Object.fromEntries(
    Object.values(coverageMapData).map((fileCoverage) => {
      const repoPath = toRepoPath(fileCoverage.path)

      return [repoPath, { ...fileCoverage, path: repoPath }]
    }),
  )

export const registerE2eCoverage = (on, outputFile) => {
  const runCoverage = libCoverage.createCoverageMap({})

  on('task', {
    e2eCoverageMerge(coverageMapData) {
      runCoverage.merge(normalize(coverageMapData))

      return null
    },
  })

  on('after:run', async () => {
    if (!runCoverage.files().length) return

    // Istanbul instruments the code SWC already compiled: positions only match the
    // `.tsx` source once mapped back through each file's `inputSourceMap`.
    const sourceCoverage = await createSourceMapStore().transformCoverage(runCoverage)

    fs.mkdirSync(path.dirname(outputFile), { recursive: true })
    const sourceCoverageData = Object.fromEntries(
      sourceCoverage.files().map((file) => [file, sourceCoverage.fileCoverageFor(file).data]),
    )

    fs.writeFileSync(outputFile, JSON.stringify(normalize(sourceCoverageData)))
  })
}
