import { renderHook } from '@testing-library/react'

import { useCanDownloadEinvoiceXml } from '~/hooks/useCanDownloadEinvoiceXml'

const mockUseSandbox = jest.fn()

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => mockUseSandbox(),
}))

const XML_SOURCE = { einvoicing: true, xmlUrl: 'https://example.com/file.xml' }

describe('useCanDownloadEinvoiceXml', () => {
  it.each([
    { isSandbox: false, isLoading: false, expected: true },
    { isSandbox: true, isLoading: false, expected: false },
    { isSandbox: false, isLoading: true, expected: false },
  ])(
    'returns $expected for sandbox $isSandbox while loading $isLoading',
    ({ expected, ...sandbox }) => {
      mockUseSandbox.mockReturnValue({ ...sandbox, productionPath: null })

      const { result } = renderHook(() => useCanDownloadEinvoiceXml())

      expect(result.current(XML_SOURCE)).toBe(expected)
    },
  )
})
