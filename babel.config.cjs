module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
    // Babel 8 defaults this to true, which keeps type-only imports written without `import type`.
    ['@babel/preset-typescript', { onlyRemoveTypeImports: false }],
  ],
  overrides: [
    // Babel 8 enables JSX in every file `preset-react` sees, so `<T>(` breaks in `.ts` files.
    { exclude: /\.[cm]?ts$/, presets: [['@babel/preset-react', { runtime: 'automatic' }]] },
  ],
}
