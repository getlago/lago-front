import { canDownloadEinvoiceXml } from '~/core/utils/einvoicing'
import { useSandbox } from '~/hooks/useSandbox'

type EinvoiceXmlSource = {
  einvoicing?: boolean | null
  xmlUrl?: string | null
}

// Until the organization is known, `isSandbox` reads false; treat that window as a sandbox
// so the XML download is never offered to a sandbox, even briefly.
export const useCanDownloadEinvoiceXml = (): ((source: EinvoiceXmlSource) => boolean) => {
  const { isSandbox, isLoading } = useSandbox()

  return (source) => canDownloadEinvoiceXml({ isSandbox: isSandbox || isLoading, ...source })
}
