type CanDownloadEinvoiceXmlParams = {
  isSandbox: boolean
  einvoicing?: boolean | null
  xmlUrl?: string | null
}

// A sandbox never produces e-invoice XML (the API returns `xmlUrl: null`), even when its
// billing entity kept `einvoicing` on, so the XML download is never offered there.
export const canDownloadEinvoiceXml = ({
  isSandbox,
  einvoicing,
  xmlUrl,
}: CanDownloadEinvoiceXmlParams): boolean => {
  if (isSandbox) return false

  return !!einvoicing || !!xmlUrl
}
