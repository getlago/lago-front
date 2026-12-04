const isLocation = (value: unknown): value is Location =>
  typeof value === 'object' && value !== null && 'assign' in value && 'reload' in value

// jsdom locks `window.location`; its methods can only be stubbed on the implementation object.
export const getLocationImpl = (): Location => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  )
  const impl: unknown = implSymbol ? Reflect.get(window.location, implSymbol) : undefined

  if (!isLocation(impl)) throw new Error('jsdom no longer exposes its Location implementation')

  return impl
}
