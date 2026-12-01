import { Scopes } from '@defra/forms-model'
import { StatusCodes } from 'http-status-codes'

import { buildAdminNavigation } from '~/src/common/nunjucks/context/build-navigation.js'
import { generateDiagnosticsForAllForms } from '~/src/services/formDiagnostics.js'

const ADMIN_TOOLS = 'Admin tools'
const DIAGNOSTICS_TITLE = 'Defra Form Diagnostics'

function generateTitling() {
  return {
    pageTitle: `${ADMIN_TOOLS} - form diagnostics`,
    pageHeading: {
      text: DIAGNOSTICS_TITLE
    },
    backLink: {
      text: 'Back to admin tools home',
      href: '/admin/index'
    }
  }
}

export default [
  /**
   * @satisfies {ServerRoute}
   */
  ({
    method: 'GET',
    path: '/admin/form-diagnostics',
    handler(_request, h) {
      const navigation = buildAdminNavigation(ADMIN_TOOLS)

      return h.view('admin/form-diagnostics', {
        ...generateTitling(),
        navigation
      })
    },
    options: {
      auth: {
        mode: 'required',
        access: {
          entity: 'user',
          scope: [`+${Scopes.FormsInspect}`]
        }
      }
    }
  }),

  /**
   * @satisfies {ServerRoute}
   */
  ({
    method: 'POST',
    path: '/admin/form-diagnostics',
    handler(request, h) {
      const { auth } = request
      const { token } = auth.credentials
      // Generate diagnostics for all forms
      // Fire-and-forget so UI doesn't timeout waiting for all forms to be processed
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      generateDiagnosticsForAllForms(token)
      return h.redirect('/admin/index').code(StatusCodes.SEE_OTHER)
    },
    options: {
      auth: {
        mode: 'required',
        access: { entity: 'user', scope: [`+${Scopes.RegenerateMetrics}`] }
      }
    }
  })
]

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
