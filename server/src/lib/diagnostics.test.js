import config from '~/src/config.js'
import { generateFormDiagnostics } from '~/src/lib/diagnostics.js'
import { postJson } from '~/src/lib/fetch.js'

jest.mock('~/src/lib/fetch.js')

describe('diagnostics', () => {
  const formId = '661e4ca5039739ef2902b214'
  const token = 'my-token'

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('generateFormDiagnostics', () => {
    test('should POST to the submission service diagnostics endpoint and return the body', async () => {
      /** @type {SubmissionsDiagnosticsResult} */
      const body = {
        totalRows: 10,
        failedRows: 2,
        missingFormVersion: true,
        missingFormDefinitionLiveVersion: true,
        missingFormDefinitionDraftVersion: false
      }

      jest.mocked(postJson).mockResolvedValueOnce({
        response: /** @type {IncomingMessage} */ ({}),
        body
      })

      const result = await generateFormDiagnostics(formId, token)

      expect(postJson).toHaveBeenCalledTimes(1)
      expect(postJson).toHaveBeenCalledWith(
        new URL(`/diagnostics/${formId}`, config.submissionUrl),
        { headers: { Authorization: `Bearer ${token}` } }
      )
      expect(result).toEqual(body)
    })

    test('should propagate errors from the submission service', async () => {
      const error = new Error('Service unavailable')
      jest.mocked(postJson).mockRejectedValueOnce(error)

      await expect(generateFormDiagnostics(formId, token)).rejects.toThrow(
        error
      )
    })
  })
})

/**
 * @import { IncomingMessage } from 'node:http'
 * @import { SubmissionsDiagnosticsResult } from '~/src/lib/diagnostics.js'
 */
