import {
  FormStatus,
  Scopes,
  getErrorMessage,
  slugSchema,
  slugify,
  titleSchema
} from '@defra/forms-model'
import Boom from '@hapi/boom'
import { StatusCodes } from 'http-status-codes'
import Joi from 'joi'

import { sessionNames } from '~/src/common/constants/session-names.js'
import { buildErrorDetails } from '~/src/common/helpers/build-error-details.js'
import { logger } from '~/src/common/helpers/logging/logger.js'
import * as forms from '~/src/lib/forms.js'
import { copyFormViewModel } from '~/src/models/forms/copy-form.js'
import { titleFormErrors } from '~/src/models/forms/create.js'
import { formsLibraryPath } from '~/src/models/links.js'

export const ROUTE_PATH_COPY = `${formsLibraryPath}/{slug}/copy/{status}`

export const schema = Joi.object().keys({
  title: titleSchema.messages({
    'string.empty': 'Enter a form name',
    'string.max': 'Form name must be 250 characters or less'
  })
})

export default [
  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, status: FormStatus } }>}
   */
  ({
    method: 'GET',
    path: ROUTE_PATH_COPY,
    async handler(request, h) {
      const { yar, params, auth } = request
      const { token } = auth.credentials
      const { slug, status } = params

      const metadata = await forms.get(slug, token)
      const definition =
        status === FormStatus.Draft
          ? await forms.getDraftFormDefinition(metadata.id, token)
          : await forms.getLiveFormDefinition(metadata.id, token)
      const validation = yar
        .flash(sessionNames.validationFailure.copyForm)
        .at(0)

      return h.view(
        'forms/copy-form',
        copyFormViewModel(metadata, definition, validation)
      )
    },
    options: {
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormEdit}`]
        }
      },
      validate: {
        params: Joi.object().keys({
          slug: slugSchema,
          status: Joi.string()
            .valid(FormStatus.Draft, FormStatus.Live)
            .required()
        })
      }
    }
  }),

  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, status: FormStatus }, Payload: Pick<FormMetadataInput, 'title'> }>}
   */
  ({
    method: 'POST',
    path: ROUTE_PATH_COPY,
    async handler(request, h) {
      const { auth, params, payload, yar } = request
      const { slug, status } = params
      const { title } = payload
      const { token } = auth.credentials

      const newSlug = slugify(title)

      try {
        await forms.get(newSlug, token)

        logger.info(
          `[formAlreadyExists] Form with slug '${newSlug}' already exists - title: '${title}'`
        )

        yar.flash(sessionNames.validationFailure.copyForm, {
          formErrors: titleFormErrors,
          formValues: payload
        })

        return h
          .redirect(request.url.pathname)
          .code(StatusCodes.SEE_OTHER)
          .takeover()
      } catch (err) {
        if (
          Boom.isBoom(err) &&
          err.output.statusCode === StatusCodes.NOT_FOUND.valueOf()
        ) {
          logger.info(
            `[formExistenceCheck] Form with slug '${newSlug}' does not exist (expected for new form creation)`
          )
        } else {
          logger.error(
            err,
            `[formExistenceCheckFailed] Failed to check if form exists for slug: ${newSlug} - ${getErrorMessage(err)}`
          )
        }
      }

      const metadataToCopy = await forms.get(slug, token)

      // Copy the form and redirect to the new form's overview page
      const metadata = await forms.copy(metadataToCopy, status, title, token)

      yar.flash(
        sessionNames.successNotification,
        status === FormStatus.Live
          ? `Live form copied as “${title}”. The copy is a draft.`
          : `Draft copied as “${title}”. Only the draft was copied.`
      )

      return h
        .redirect(`${formsLibraryPath}/${metadata.slug}`)
        .code(StatusCodes.SEE_OTHER)
    },
    options: {
      validate: {
        params: Joi.object().keys({
          slug: slugSchema,
          status: Joi.string()
            .valid(FormStatus.Draft, FormStatus.Live)
            .required()
        }),
        payload: Joi.object().keys({
          title: schema.extract('title')
        }),
        failAction: redirectWithErrors
      },
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormEdit}`]
        }
      }
    }
  })
]

/**
 * @param {Request} request
 * @param {ResponseToolkit} h
 * @param {Error} [error]
 */
export function redirectWithErrors(request, h, error) {
  const { payload, yar, url } = request
  const { pathname: redirectTo } = url

  if (error && error instanceof Joi.ValidationError) {
    const formErrors = buildErrorDetails(error)

    yar.flash(sessionNames.validationFailure.copyForm, {
      formErrors,
      formValues: payload
    })
  }

  // Redirect POST to GET without resubmit on back button
  return h.redirect(redirectTo).code(StatusCodes.SEE_OTHER).takeover()
}

/**
 * @import { FormMetadataInput } from '@defra/forms-model'
 * @import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi'
 */
