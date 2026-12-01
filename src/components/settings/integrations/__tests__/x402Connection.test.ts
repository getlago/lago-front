import {
  getEnabledX402Environment,
  getX402Environment,
  getX402EnvironmentNotEnabledTranslation,
  getX402Families,
  getX402Family,
  isValidAllowedOrigin,
  parseAllowedOrigins,
  X402EnvironmentEnum,
  X402FamilyEnum,
} from '../x402Connection'

describe('x402Connection', () => {
  describe('getEnabledX402Environment', () => {
    it.each([
      [false, false, X402EnvironmentEnum.Testnet],
      [true, false, X402EnvironmentEnum.Mainnet],
      [false, true, X402EnvironmentEnum.Testnet],
      [true, true, X402EnvironmentEnum.Testnet],
    ])(
      'GIVEN the mainnet flag is %s AND the organization is a sandbox: %s THEN returns %s',
      (isMainnetEnabled, isSandbox, expected) => {
        expect(getEnabledX402Environment({ isMainnetEnabled, isSandbox })).toBe(expected)
      },
    )
  })

  describe('getX402EnvironmentNotEnabledTranslation', () => {
    it('GIVEN a sandbox AND mainnet THEN explains a sandbox runs on testnet only', () => {
      expect(getX402EnvironmentNotEnabledTranslation(X402EnvironmentEnum.Mainnet, true)).toBe(
        'text_17961382103185ykhpl079gc',
      )
    })

    it.each([
      [X402EnvironmentEnum.Mainnet, false, 'text_1795597424592poag3pnfzfm'],
      [X402EnvironmentEnum.Testnet, false, 'text_1795597424592pjv44j8d3fz'],
      [X402EnvironmentEnum.Testnet, true, 'text_1795597424592pjv44j8d3fz'],
    ])(
      'GIVEN %s AND the organization is a sandbox: %s THEN says the environment is not enabled',
      (environment, isSandbox, expected) => {
        expect(getX402EnvironmentNotEnabledTranslation(environment, isSandbox)).toBe(expected)
      },
    )
  })

  describe('isValidAllowedOrigin', () => {
    it.each([
      'https://example.com',
      'https://api.example.com',
      'https://api.example.com:8443',
      'HTTPS://API.Example.com/',
      'http://localhost:3000',
      'http://127.0.0.1:8080',
      'http://[::1]:3000',
    ])('GIVEN %s THEN accepts it', (origin) => {
      expect(isValidAllowedOrigin(origin)).toBe(true)
    })

    it.each([
      'https://api.example.com/v1',
      'https://*.example.com',
      'api.example.com',
      'http://api.example.com',
      'https://api.example.com:70000',
      'https://user@api.example.com',
      'https://api.example.com?x=1',
    ])('GIVEN %s THEN refuses it', (origin) => {
      expect(isValidAllowedOrigin(origin)).toBe(false)
    })
  })

  describe('parseAllowedOrigins', () => {
    it('GIVEN origins separated by commas and new lines THEN returns each one once trimmed', () => {
      expect(parseAllowedOrigins(' https://a.com,\nhttps://b.com\n\n, https://c.com ')).toEqual([
        'https://a.com',
        'https://b.com',
        'https://c.com',
      ])
    })

    it('GIVEN only separators THEN returns nothing', () => {
      expect(parseAllowedOrigins(' ,\n ')).toEqual([])
    })
  })

  describe('getX402Environment', () => {
    it('GIVEN testnet networks THEN returns testnet', () => {
      expect(getX402Environment(['eip155:84532'])).toBe(X402EnvironmentEnum.Testnet)
    })

    it('GIVEN mainnet networks THEN returns mainnet', () => {
      expect(getX402Environment(['solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'])).toBe(
        X402EnvironmentEnum.Mainnet,
      )
    })

    it('GIVEN no known network THEN returns undefined', () => {
      expect(getX402Environment(['eip155:1'])).toBeUndefined()
    })
  })

  describe('getX402Families', () => {
    it('GIVEN both chain families THEN returns each family once', () => {
      expect(
        getX402Families(['eip155:8453', 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp', 'eip155:8453']),
      ).toEqual([X402FamilyEnum.Evm, X402FamilyEnum.Svm])
    })
  })

  describe('getX402Family', () => {
    it.each([
      ['eip155:84532', X402FamilyEnum.Evm],
      ['eip155:10', X402FamilyEnum.Evm],
      ['solana:4uhcVJyU9pJkvQyS88uRDiswHXSCkY3z', X402FamilyEnum.Svm],
      ['cosmos:cosmoshub-4', undefined],
    ])('GIVEN %s THEN returns %s', (network, family) => {
      expect(getX402Family(network)).toBe(family)
    })
  })
})
