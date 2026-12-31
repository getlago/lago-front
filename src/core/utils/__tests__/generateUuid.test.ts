import { generateUuid } from '~/core/utils/generateUuid'

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const originalCrypto = globalThis.crypto

const stubCrypto = (value: Partial<Crypto>): void => {
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true, writable: true })
}

const fillWith =
  (byte: number): Crypto['getRandomValues'] =>
  (array) => {
    if (array instanceof Uint8Array) array.fill(byte)

    return array
  }

describe('generateUuid', () => {
  afterEach(() => {
    stubCrypto(originalCrypto)
  })

  describe('GIVEN a secure page', () => {
    it('THEN should return the native UUID', () => {
      const nativeUuid = '3b241101-e2bb-4255-8caf-4136c566a962'

      stubCrypto({ randomUUID: () => nativeUuid })

      expect(generateUuid()).toBe(nativeUuid)
    })
  })

  describe('GIVEN a plain HTTP page, where crypto.randomUUID is undefined', () => {
    it.each([
      ['lowest', 0x00, '00000000-0000-4000-8000-000000000000'],
      ['zero-padded', 0x0a, '0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a'],
      ['highest', 0xff, 'ffffffff-ffff-4fff-bfff-ffffffffffff'],
    ])('THEN should set the v4 bits on the %s random bytes', (_, byte, expected) => {
      stubCrypto({ getRandomValues: fillWith(byte) })

      expect(generateUuid()).toBe(expected)
    })

    it('THEN should return a different valid UUID v4 on each call', () => {
      stubCrypto({ getRandomValues: (array) => originalCrypto.getRandomValues(array) })

      const uuids = Array.from({ length: 100 }, () => generateUuid())

      expect(new Set(uuids).size).toBe(100)
      uuids.forEach((uuid) => expect(uuid).toMatch(UUID_V4_REGEX))
    })
  })
})
