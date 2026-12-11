import libCoverage from 'istanbul-lib-coverage'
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

  on('after:run', () => {
    if (!runCoverage.files().length) return

    fs.mkdirSync(path.dirname(outputFile), { recursive: true })
    fs.writeFileSync(outputFile, JSON.stringify(runCoverage.toJSON()))
  })
}
