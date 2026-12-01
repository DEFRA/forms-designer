import { logger } from '~/src/common/helpers/logging/logger.js'
import { generateFormDiagnostics } from '~/src/lib/diagnostics.js'
import * as forms from '~/src/lib/forms.js'
import { generateDiagnosticsForAllForms } from '~/src/services/formDiagnostics.js'

jest.mock('~/src/common/helpers/logging/logger.js', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn()
  }
}))
jest.mock('~/src/lib/diagnostics.js')
jest.mock('~/src/lib/forms.js')

/**
 * @param {Partial<SubmissionsDiagnosticsResult>} [overrides]
 * @returns {SubmissionsDiagnosticsResult}
 */
function buildResult(overrides = {}) {
  return {
    totalRows: 10,
    failedRows: 0,
    missingFormVersion: 0,
    missingFormDefinitionLiveVersion: 0,
    missingFormDefinitionDraftVersion: 0,
    ...overrides
  }
}

const token = 'my-token'

const formA = /** @type {FormMetadata} */ ({ id: 'id-a', slug: 'form-a' })
const formB = /** @type {FormMetadata} */ ({ id: 'id-b', slug: 'form-b' })
const formC = /** @type {FormMetadata} */ ({ id: 'id-c', slug: 'form-c' })

describe('formDiagnostics', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('generateDiagnosticsForAllForms', () => {
    it('generates diagnostics for every form and logs per-form results', async () => {
      jest.mocked(forms.listAll).mockResolvedValue([formA, formB])
      jest
        .mocked(generateFormDiagnostics)
        .mockResolvedValueOnce(buildResult({ totalRows: 5 }))
        .mockResolvedValueOnce(
          buildResult({
            totalRows: 7,
            missingFormVersion: 2,
            missingFormDefinitionLiveVersion: 1,
            missingFormDefinitionDraftVersion: 1
          })
        )

      await generateDiagnosticsForAllForms(token)

      expect(forms.listAll).toHaveBeenCalledWith(token)
      expect(generateFormDiagnostics).toHaveBeenCalledTimes(2)
      expect(generateFormDiagnostics).toHaveBeenCalledWith('id-a', token)
      expect(generateFormDiagnostics).toHaveBeenCalledWith('id-b', token)

      const infoMessages = jest.mocked(logger.info).mock.calls.map(([m]) => m)
      expect(infoMessages).toEqual([
        'Generating diagnostics for 2 forms',
        'Generating diagnostics for form form-a (id-a)',
        'Generating diagnostics for form form-b (id-b)',
        'Finished diagnostics for form form-a (id-a): 5 rows, 0 failed, 0 missing form version, 0 missing live form definition version, 0 missing draft form definition version',
        'Finished diagnostics for form form-b (id-b): 7 rows, 0 failed, 2 missing form version, 1 missing live form definition version, 1 missing draft form definition version',
        'Finished diagnostics for 2 forms (2 succeeded, 0 failed)'
      ])
      expect(logger.error).not.toHaveBeenCalled()
    })

    it('runs form diagnostics in parallel', async () => {
      jest.mocked(forms.listAll).mockResolvedValue([formA, formB])

      /** @type {((value: SubmissionsDiagnosticsResult) => void)[]} */
      const resolvers = []
      jest.mocked(generateFormDiagnostics).mockImplementation(
        () =>
          new Promise((resolve) => {
            resolvers.push(resolve)
          })
      )

      const promise = generateDiagnosticsForAllForms(token)

      // Allow listAll to resolve and the map to kick off every request
      await Promise.resolve()
      await Promise.resolve()

      expect(generateFormDiagnostics).toHaveBeenCalledTimes(2)

      resolvers.forEach((resolve) => resolve(buildResult()))
      await promise
    })

    it('counts forms with failed rows as failed in the summary', async () => {
      jest.mocked(forms.listAll).mockResolvedValue([formA, formB])
      jest
        .mocked(generateFormDiagnostics)
        .mockResolvedValueOnce(buildResult({ failedRows: 3 }))
        .mockResolvedValueOnce(buildResult())

      await generateDiagnosticsForAllForms(token)

      expect(logger.info).toHaveBeenLastCalledWith(
        'Finished diagnostics for 2 forms (1 succeeded, 1 failed)'
      )
    })

    it('logs an error for a rejected form and continues with the others', async () => {
      const error = new Error('Boom')

      jest.mocked(forms.listAll).mockResolvedValue([formA, formB, formC])
      jest
        .mocked(generateFormDiagnostics)
        .mockResolvedValueOnce(buildResult())
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(buildResult({ failedRows: 1 }))

      await expect(
        generateDiagnosticsForAllForms(token)
      ).resolves.toBeUndefined()

      expect(generateFormDiagnostics).toHaveBeenCalledTimes(3)
      expect(logger.error).toHaveBeenCalledTimes(1)
      expect(logger.error).toHaveBeenCalledWith(
        error,
        'Failed diagnostics for form form-b (id-b): Boom'
      )
      expect(logger.info).toHaveBeenCalledWith(
        expect.stringContaining('Finished diagnostics for form form-a (id-a)')
      )
      expect(logger.info).toHaveBeenCalledWith(
        expect.stringContaining('Finished diagnostics for form form-c (id-c)')
      )
      expect(logger.info).toHaveBeenLastCalledWith(
        'Finished diagnostics for 3 forms (1 succeeded, 2 failed)'
      )
    })

    it('handles no forms', async () => {
      jest.mocked(forms.listAll).mockResolvedValue([])

      await generateDiagnosticsForAllForms(token)

      expect(generateFormDiagnostics).not.toHaveBeenCalled()
      expect(logger.info).toHaveBeenCalledWith(
        'Generating diagnostics for 0 forms'
      )
      expect(logger.info).toHaveBeenLastCalledWith(
        'Finished diagnostics for 0 forms (0 succeeded, 0 failed)'
      )
    })
  })
})

/**
 * @import { FormMetadata } from '@defra/forms-model'
 * @import { SubmissionsDiagnosticsResult } from '~/src/lib/diagnostics.js'
 */
