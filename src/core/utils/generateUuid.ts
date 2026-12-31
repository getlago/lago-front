export const generateUuid = (): string => {
  // Browsers leave `crypto.randomUUID` undefined on plain HTTP, except on localhost.
  // eslint-disable-next-line no-restricted-syntax
  const nativeUuid = crypto.randomUUID?.()

  if (nativeUuid) return nativeUuid

  const bytes = crypto.getRandomValues(new Uint8Array(16))

  // RFC 9562: version 4 in byte 6, variant 10 in byte 8.
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
