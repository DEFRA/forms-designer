import config from '~/src/config.js'
import { postJson } from '~/src/lib/fetch.js'
import { getHeaders } from '~/src/lib/utils.js'

/**
 * @typedef {object} SubmissionsDiagnosticsResult
 * @property {number} totalRows - the number of rows processed
 * @property {number} failedRows - the number of rows that failed
 * @property {boolean} missingFormVersion - whether the form has a missing form version
 * @property {boolean} missingFormDefinitionLiveVersion - whether the live form definition has no form version
 * @property {boolean} missingFormDefinitionDraftVersion - whether the draft form definition has no form version
 */

const diagnosticsEndpoint = new URL('/diagnostics/', config.submissionUrl)

/**
 * Generate some diagnostics for a form
 * @param {string} formId
 * @param {string} token
 * @returns {Promise<SubmissionsDiagnosticsResult>}
 */
export async function generateFormDiagnostics(formId, token) {
  const postJsonByType =
    /** @type {typeof postJson<SubmissionsDiagnosticsResult>} */ (postJson)
  const requestUrl = new URL(formId, diagnosticsEndpoint)
  const { body } = await postJsonByType(requestUrl, {
    ...getHeaders(token)
  })
  return body
}
