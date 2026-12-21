import { canDownloadEinvoiceXml } from '~/core/utils/einvoicing'

describe('canDownloadEinvoiceXml', () => {
  it.each([
    { isSandbox: false, einvoicing: true, xmlUrl: null, expected: true },
    { isSandbox: false, einvoicing: false, xmlUrl: 'https://example.com/file.xml', expected: true },
    { isSandbox: false, einvoicing: false, xmlUrl: null, expected: false },
    { isSandbox: false, einvoicing: undefined, xmlUrl: undefined, expected: false },
    { isSandbox: true, einvoicing: true, xmlUrl: null, expected: false },
    { isSandbox: true, einvoicing: false, xmlUrl: 'https://example.com/file.xml', expected: false },
    { isSandbox: true, einvoicing: true, xmlUrl: 'https://example.com/file.xml', expected: false },
  ])(
    'returns $expected for sandbox $isSandbox, einvoicing $einvoicing, xmlUrl $xmlUrl',
    ({ expected, ...params }) => {
      expect(canDownloadEinvoiceXml(params)).toBe(expected)
    },
  )
})
