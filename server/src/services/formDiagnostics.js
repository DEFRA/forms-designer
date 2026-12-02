import { getErrorMessage } from '@defra/forms-model'

import { logger } from '~/src/common/helpers/logging/logger.js'
import { generateFormDiagnostics } from '~/src/lib/diagnostics.js'
import * as forms from '~/src/lib/forms.js'

/**
 * Generate diagnostics for all forms
 * @param {string} token
 */
export async function generateDiagnosticsForAllForms(token) {
  const allForms = await forms.listAll(token)

  logger.info(`Generating diagnostics for ${allForms.length} forms`)
  const results = await Promise.allSettled(
    allForms.map(async (metadata) => {
      const label = `${metadata.slug} (${metadata.id})`
      logger.info(`Generating diagnostics for form ${label}`)

      try {
        const result = await generateFormDiagnostics(metadata.id, token)
        const missingTextLines = []
        if (result.missingFormVersion) {
          missingTextLines.push('missing form version in submission')
        }
        if (result.missingFormDefinitionLiveVersion) {
          missingTextLines.push('missing live form definition version')
        }
        if (result.missingFormDefinitionDraftVersion) {
          missingTextLines.push('missing draft form definition version')
        }
        const missingText = missingTextLines.join(', ')
        logger.info(
          `Finished diagnostics for form ${label}: ${result.totalRows} rows, ${result.failedRows} failed, ${missingText}`
        )
        return result
      } catch (err) {
        logger.error(
          err,
          `Failed diagnostics for form ${label}: ${getErrorMessage(err)}`
        )
        throw err
      }
    })
  )

  const failed = results.filter(
    (r) => r.status === 'rejected' || r.value.failedRows > 0
  ).length
  logger.info(
    `Finished diagnostics for ${allForms.length} forms (${allForms.length - failed} succeeded, ${failed} failed)`
  )
}
