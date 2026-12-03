import { performance } from 'node:perf_hooks'
import { PassThrough } from 'node:stream'

import { Scopes, getErrorMessage } from '@defra/forms-model'
import Boom from '@hapi/boom'
import Archiver from 'archiver'
import { StatusCodes } from 'http-status-codes'
import Joi from 'joi'

import { sessionNames } from '~/src/common/constants/session-names.js'
import {
  getUserScopes,
  mapUserForAudit
} from '~/src/common/helpers/auth/user-helper.js'
import { buildAdminNavigation } from '~/src/common/nunjucks/context/build-navigation.js'
import config from '~/src/config.js'
import * as forms from '~/src/lib/forms.js'
import { getUser } from '~/src/lib/manage.js'
import {
  publishFormsBackupRequestedEvent,
  publishPlatformCsatExcelRequestedEvent
} from '~/src/messaging/publish.js'
import adminDeadLetterQueuesRoutes from '~/src/routes/admin/dead-letter-queues.js'
import adminFormDiagnosticsRoutes from '~/src/routes/admin/form-diagnostics.js'
import adminFormInspectRoutes from '~/src/routes/admin/form-inspect.js'
import adminFormMetricsRoutes from '~/src/routes/admin/form-metrics.js'
import adminResetSaveAndExitRoutes from '~/src/routes/admin/reset-save-and-exit.js'
import { sendFeedbackSubmissionsFile } from '~/src/services/formSubmissionService.js'

export const ROUTE_FULL_PATH = '/admin/index'

const schema = Joi.object({
  action: Joi.string().valid('feedback', 'download').required()
})

/**
 * @param { string | undefined } email
 */
export function generateSuccessMessage(email) {
  return `
  <h3 class="govuk-notification-banner__heading">
    We have emailed a link to your email
  </h3>
  <p class="govuk-body">This might take a couple of minutes.</p>
  <p class="govuk-body">Email: ${email}</p>`
}

export function generateTitling() {
  const pageTitle = 'Admin tools'

  return {
    pageTitle,
    pageHeading: {
      text: pageTitle
    },
    backLink: {
      text: 'Back to form library',
      href: '/library'
    }
  }
}

export default [
  /**
   * @satisfies {ServerRoute<{ Params: { slug: string } }>}
   */
  ({
    method: 'GET',
    path: ROUTE_FULL_PATH,
    handler(request, h) {
      const { yar, auth } = request

      const navigation = buildAdminNavigation('Admin tools')

      // Saved banner
      const notification = /** @type {string[] | undefined} */ (
        yar.flash(sessionNames.successNotification).at(0)
      )

      const scopes = getUserScopes(auth)

      return h.view('admin/index', {
        ...generateTitling(),
        navigation,
        notification,
        feedbackRetentionPeriodInMonths: config.feedbackRetentionPeriodInMonths,
        supports: {
          feedback: scopes.includes(Scopes.FormsFeedbackAllForms),
          download: scopes.includes(Scopes.FormsBackup),
          resetSaveAndExit: scopes.includes(Scopes.ResetSaveAndExit),
          deadLetterQueues: scopes.includes(Scopes.DeadLetterQueues),
          formInspect: scopes.includes(Scopes.FormsInspect),
          formMetrics: scopes.includes(Scopes.FormsReport),
          formMetricsRegen: scopes.includes(Scopes.RegenerateMetrics),
          formDiagnostics: scopes.includes(Scopes.FormsInspect)
        }
      })
    },
    options: {
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [
            Scopes.FormsFeedbackAllForms,
            Scopes.FormsBackup,
            Scopes.ResetSaveAndExit,
            Scopes.DeadLetterQueues,
            Scopes.FormsInspect
          ]
        }
      }
    }
  }),

  /**
   * @satisfies {ServerRoute<{ Payload: { action: string } }>}
   */
  ({
    method: 'POST',
    path: ROUTE_FULL_PATH,
    async handler(request, h) {
      const { auth, yar, payload } = request
      const { token } = auth.credentials
      const { action } = payload

      const scopes = getUserScopes(auth)

      if (action === 'download') {
        if (!scopes.includes(Scopes.FormsBackup)) {
          throw Boom.forbidden('FormsBackup scope required')
        }
        return downloadAllFormsAsZip(request, h)
      }

      // feedback action: Request all forms by omitting the formId
      if (!scopes.includes(Scopes.FormsFeedbackAllForms)) {
        throw Boom.forbidden('FormsFeedbackAllForms scope required')
      }
      await sendFeedbackSubmissionsFile(undefined, token)

      const user = mapUserForAudit(auth.credentials.user)
      const { email } = await getUser(token, user.id)

      await publishPlatformCsatExcelRequestedEvent(
        {
          formId: 'platform',
          formName: 'all',
          notificationEmail: email.toLowerCase()
        },
        user
      )

      yar.flash(
        sessionNames.successNotification,
        generateSuccessMessage(email.toLowerCase())
      )

      // Redirect to same page
      return h.redirect('/admin/index').code(StatusCodes.SEE_OTHER)
    },
    options: {
      validate: {
        payload: schema
      },
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [Scopes.FormsFeedbackAllForms, Scopes.FormsBackup]
        }
      }
    }
  }),
  ...adminResetSaveAndExitRoutes,
  ...adminDeadLetterQueuesRoutes,
  ...adminFormInspectRoutes,
  ...adminFormMetricsRoutes,
  ...adminFormDiagnosticsRoutes
]

/**
 * Process a single form - fetch definitions and append to archive
 * @param {FormMetadata} metadata
 * @param {string} token
 * @param {ReturnType<Archiver>} archive
 */
async function processForm(metadata, token, archive) {
  // Add metadata first under {id}/metadata.json
  const metadataName = `${metadata.id}/metadata.json`
  const metadataJson = JSON.stringify(metadata, null, 2)
  archive.append(metadataJson, { name: metadataName })

  // Then append definitions under {id}/definition_*.json
  const definition = await getFormDefinitions(metadata, token)
  appendFormDefinitionsToArchive(metadata.id, archive, definition)
}

/**
 * Download all forms as a ZIP file
 * @param {Request<{ Payload: { action: string } }>} request
 * @param {ResponseToolkit<{ Payload: { action: string; }; }>} responseToolkit
 * @returns {Promise<ResponseObject>}
 */
async function downloadAllFormsAsZip(request, responseToolkit) {
  const { auth } = request
  const { token } = auth.credentials
  const user = mapUserForAudit(auth.credentials.user)

  try {
    const startedAt = performance.now()
    const { archive, stream } = createArchiveStream()
    attachArchiveEventHandlers(archive, stream, request)

    const { totalForms, manifestEntities } = await processAllForms(
      token,
      archive
    )

    if (totalForms === 0) {
      request.logger.warn('[downloadAllForms] No forms found for download')
      return responseToolkit
        .response({ message: 'No forms available to download' })
        .code(StatusCodes.NOT_FOUND)
    }

    appendManifestToArchive(archive, totalForms, manifestEntities)

    request.logger.info(
      {
        totalForms,
        userId: user.id
      },
      '[downloadAllForms] Finalizing archive'
    )

    const buffer = await finalizeArchiveToBuffer(archive, stream)

    const durationMs = performance.now() - startedAt
    await publishFormsBackupRequestedEvent(user, totalForms, durationMs)
    return createZipResponseFromBuffer(responseToolkit, buffer)
  } catch (err) {
    request.logger.error(
      err,
      `[downloadAllForms] Failed to create ZIP - ${getErrorMessage(err)}`
    )
    return responseToolkit
      .response({
        message: 'Failed to download forms',
        error: getErrorMessage(err)
      })
      .code(StatusCodes.INTERNAL_SERVER_ERROR)
  }
}

/**
 * Create archive and stream
 * @returns {{ archive: ReturnType<Archiver>, stream: PassThrough }}
 */
function createArchiveStream() {
  const stream = new PassThrough()
  const archive = Archiver('zip', { zlib: { level: 1 } })
  archive.pipe(stream)
  return { archive, stream }
}

/**
 * Build a response with zip headers
 * @param {ResponseToolkit<{ Payload: { action: string; }; }>} responseToolkit
 * @param {Buffer} buffer
 * @returns {ResponseObject}
 */
function createZipResponseFromBuffer(responseToolkit, buffer) {
  const response = responseToolkit.response(buffer)
  response.header('Content-Type', 'application/zip')
  response.header('Content-Disposition', 'attachment; filename="forms.zip"')
  response.header('Content-Length', buffer.length.toString())
  return response
}

/**
 * Finalize archive and resolve to a buffer
 * @param {ReturnType<Archiver>} archive
 * @param {PassThrough} stream
 * @returns {Promise<Buffer>}
 */
async function finalizeArchiveToBuffer(archive, stream) {
  /** @type {Buffer[]} */
  const chunks = []

  const bufferPromise = new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(chunk))
    stream.on('end', () => resolve(Buffer.concat(chunks)))
    stream.on('error', reject)
  })

  await archive.finalize()
  return bufferPromise
}

/**
 * Attach archive event handlers
 * @param {ReturnType<Archiver>} archive
 * @param {PassThrough} stream
 * @param {Request<{ Payload: { action: string } }>} request
 */
function attachArchiveEventHandlers(archive, stream, request) {
  archive.on('warning', (/**  @type {Error} */ err) => {
    request.logger.warn(
      err,
      `[downloadAllForms] Archive warning - ${getErrorMessage(err)}`
    )
  })

  archive.on('error', (/**  @type {Error} */ err) => {
    request.logger.error(
      err,
      `[downloadAllForms] Archive error - ${getErrorMessage(err)}`
    )
    stream.destroy(err)
  })
}

/**
 * Process all forms and append metadata/definitions to archive
 * @param {string} token
 * @param {ReturnType<Archiver>} archive
 * @returns {Promise<{ totalForms: number, manifestEntities: { id: string, title: string, slug: string }[] }>}
 */
async function processAllForms(token, archive) {
  const allForms = await forms.listAll(token)

  /** @type {{ id: string, title: string, slug: string }[]} */
  const manifestEntities = allForms.map((metadata) => ({
    id: metadata.id,
    title: metadata.title,
    slug: metadata.slug
  }))

  await Promise.all(
    allForms.map((metadata) => processForm(metadata, token, archive))
  )

  return { totalForms: allForms.length, manifestEntities }
}

/**
 * Append manifest.json to archive
 * @param {ReturnType<Archiver>} archive
 * @param {number} totalForms
 * @param {{ id: string, title: string, slug: string }[]} manifestEntities
 */
function appendManifestToArchive(archive, totalForms, manifestEntities) {
  const manifest = {
    forms: {
      count: totalForms,
      entities: manifestEntities
    }
  }
  archive.append(JSON.stringify(manifest, null, 2), {
    name: 'manifest.json'
  })
}

/**
 * Retrieve both live and draft form definitions
 * @param {FormMetadata} metadata - The form metadata
 * @param {string} token - Auth token
 * @returns {Promise<{ liveDefinition?: FormDefinition , draftDefinition?: FormDefinition }>}
 */
async function getFormDefinitions(metadata, token) {
  const [liveDefinition, draftDefinition] = await Promise.all([
    metadata.live
      ? forms.getLiveFormDefinition(metadata.id, token).catch(ignore404Error)
      : undefined,
    metadata.draft
      ? forms.getDraftFormDefinition(metadata.id, token).catch(ignore404Error)
      : undefined
  ])

  return { liveDefinition, draftDefinition }
}

/**
 *
 * @param {Error & {data?:{statusCode: StatusCodes}}} err
 * @returns {undefined | never}
 */
function ignore404Error(err) {
  if (err.data?.statusCode === StatusCodes.NOT_FOUND) {
    return undefined
  }
  throw err
}

/**
 * Append form definitions using id-based folder paths
 * @param {string} id form ID
 * @param {ReturnType<Archiver>} archive archive instance
 * @param {Awaited<ReturnType<getFormDefinitions>>} definition form definitions
 */
function appendFormDefinitionsToArchive(id, archive, definition) {
  const liveFilename = `${id}/definition_live.json`
  const draftFilename = `${id}/definition_draft.json`
  if (definition.liveDefinition) {
    const jsonString = JSON.stringify(definition.liveDefinition, null, 2)
    archive.append(jsonString, { name: liveFilename })
  }
  if (definition.draftDefinition) {
    const jsonString = JSON.stringify(definition.draftDefinition, null, 2)
    archive.append(jsonString, { name: draftFilename })
  }
}

/**
 * @import { ServerRoute, Request, ResponseToolkit, ResponseObject } from '@hapi/hapi'
 * @import { FormMetadata, FormDefinition } from '@defra/forms-model'
 */
