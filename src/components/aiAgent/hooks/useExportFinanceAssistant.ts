import { gql } from '@apollo/client'

import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import {
  ExportFinanceAssistantResultMutation,
  LagoApiError,
  useExportFinanceAssistantResultMutation,
} from '~/generated/graphql'

gql`
  mutation exportFinanceAssistantResult($input: ExportFinanceAssistantResultInput!) {
    exportFinanceAssistantResult(input: $input) {
      fileUrl
      filename
    }
  }
`

type ExportResult = ExportFinanceAssistantResultMutation['exportFinanceAssistantResult']

type UseExportFinanceAssistantReturn = {
  exportResult: (messageId: string) => Promise<ExportResult | undefined>
  loading: boolean
}

export const useExportFinanceAssistant = (): UseExportFinanceAssistantReturn => {
  const [exportFinanceAssistantResult, { loading }] = useExportFinanceAssistantResultMutation({
    context: {
      silentErrorCodes: [LagoApiError.ExportUnavailable, LagoApiError.ExportExpired],
    },
  })

  const exportResult = async (messageId: string): Promise<ExportResult | undefined> => {
    const { data, errors } = await exportFinanceAssistantResult({
      variables: { input: { messageId } },
    })

    if (
      hasDefinedGQLError('ExportUnavailable', errors) ||
      hasDefinedGQLError('ExportExpired', errors)
    ) {
      addToast({ severity: 'danger', translateKey: 'text_1782899568265bph7iv6nops' })

      return undefined
    }

    const result = data?.exportFinanceAssistantResult

    if (!result?.fileUrl) {
      return undefined
    }

    // The CSV is stored server-side and served as text/csv, so a plain same-tab
    // anchor triggers the download in place — no fetch (avoids the cross-origin
    // CORS block on the blob URL) and no lingering about:blank tab.
    const link = document.createElement('a')

    link.href = result.fileUrl
    link.download = result.filename
    document.body.appendChild(link)
    link.click()
    link.remove()

    return result
  }

  return { exportResult, loading }
}
