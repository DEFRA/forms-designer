import { Scopes, pageTypeSchema } from '@defra/forms-model'
import { StatusCodes } from 'http-status-codes'
import Joi from 'joi'

import { sessionNames } from '~/src/common/constants/session-names.js'
import { copyPage } from '~/src/lib/editor.js'
import { getValidationErrorsFromSession } from '~/src/lib/error-helper.js'
import * as forms from '~/src/lib/forms.js'
import { redirectWithErrors } from '~/src/lib/redirect-helper.js'
import * as viewModel from '~/src/models/forms/editor-v2/page.js'
import { copyPageConfirmationPageViewModel } from '~/src/models/forms/editor-v2/page.js'
import { determineEditUrl } from '~/src/models/forms/editor-v2/pages.js'
import { editorv2Path } from '~/src/models/links.js'

export const ROUTE_FULL_PATH_PAGE = `/library/{slug}/editor-v2/page/{pageId?}`
export const ROUTE_FULL_PATH_PAGE_COPY_CONFIRMATION =
  '/library/{slug}/editor-v2/page/{pageId}/copy-confirmation'

const errorKey = sessionNames.validationFailure.editorPage

export const schema = Joi.object().keys({
  pageType: pageTypeSchema.messages({
    '*': 'Select a page type'
  })
})

export const copyPageSchema = Joi.object().keys({
  copyTitle: Joi.string().required()
})

export default [
  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, pageNum: string } }>}
   */
  ({
    method: 'GET',
    path: ROUTE_FULL_PATH_PAGE,
    async handler(request, h) {
      const { yar } = request
      const { params, auth } = request
      const { token } = auth.credentials
      const { slug } = params

      // Form metadata, validation errors
      const metadata = await forms.get(slug, token)
      const formDefinition = await forms.getDraftFormDefinition(
        metadata.id,
        token
      )

      const validation = getValidationErrorsFromSession(yar, errorKey)

      return h.view(
        'forms/question-radios',
        viewModel.pageViewModel(metadata, formDefinition, {}, validation)
      )
    },
    options: {
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormRead}`]
        }
      }
    }
  }),

  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, pageId: string | undefined }, Payload: Pick<FormEditorInputPage, 'pageType'> }>}
   */
  ({
    method: 'POST',
    path: ROUTE_FULL_PATH_PAGE,
    handler(request, h) {
      const { payload, params } = request
      const { slug, pageId } = params
      const { pageType } = payload

      // Redirect POST to GET without resubmit on back button
      return h
        .redirect(
          editorv2Path(
            slug,
            `page/${pageId ?? 'new'}/${pageType}/new${pageType === 'guidance' ? '' : '/type'}`
          )
        )
        .code(StatusCodes.SEE_OTHER)
    },
    options: {
      validate: {
        payload: schema,
        failAction: (request, h, error) => {
          return redirectWithErrors(request, h, error, errorKey)
        }
      },
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormEdit}`]
        }
      }
    }
  }),

  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, pageId: string } }>}
   */
  ({
    method: 'GET',
    path: ROUTE_FULL_PATH_PAGE_COPY_CONFIRMATION,
    async handler(request, h) {
      const { params, auth } = request
      const { token } = auth.credentials
      const { slug, pageId } = params

      // Form metadata, definition
      const metadata = await forms.get(slug, token)
      const definition = await forms.getDraftFormDefinition(metadata.id, token)

      return h.view(
        'forms/confirmation-page',
        copyPageConfirmationPageViewModel(metadata, definition, pageId)
      )
    },
    options: {
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormEdit}`]
        }
      }
    }
  }),

  /**
   * @satisfies {ServerRoute<{ Params: { slug: string, pageId: string }, Payload: { copyTitle: string} }>}
   */
  ({
    method: 'POST',
    path: ROUTE_FULL_PATH_PAGE_COPY_CONFIRMATION,
    async handler(request, h) {
      const { params, auth, yar } = request
      const { token } = auth.credentials
      const { slug, pageId } = params
      const { copyTitle } = request.payload
      // Form metadata
      const metadata = await forms.get(slug, token)
      const newPageId = await copyPage(metadata.id, token, pageId, copyTitle)

      // Guidance pages have their own edit screen, which needs the new component id
      const definition = await forms.getDraftFormDefinition(metadata.id, token)
      const newPage = definition.pages.find(({ id }) => id === newPageId)
      if (!newPage) {
        yar.flash(sessionNames.successNotification, 'Page copied')
        return h
          .redirect(editorv2Path(slug, 'pages'))
          .code(StatusCodes.SEE_OTHER)
      }

      // Success banner
      yar.flash(sessionNames.successNotification, {
        html: `<h3 class="govuk-notification-banner__heading">Page copied</h3>
          <p class="govuk-body">Rename it so it is clear what the page is for.</p>`
      })

      return h
        .redirect(determineEditUrl(newPage, false, editorv2Path(slug, 'page/')))
        .code(StatusCodes.SEE_OTHER)
    },
    options: {
      validate: {
        payload: copyPageSchema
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
 * @import { FormEditorInputPage } from '@defra/forms-model'
 * @import { ServerRoute } from '@hapi/hapi'
 */
