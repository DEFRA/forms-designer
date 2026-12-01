import { StatusCodes } from 'http-status-codes'

import { createServer } from '~/src/createServer.js'
import { generateDiagnosticsForAllForms } from '~/src/services/formDiagnostics.js'
import {
  auth as authAdmin,
  authSuperAdmin as auth
} from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/services/formDiagnostics.js')

describe('Form diagnostics routes', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET /admin/form-diagnostics', () => {
    test('should render the form diagnostics page', async () => {
      const { response, container } = await renderResponse(server, {
        method: 'get',
        url: '/admin/form-diagnostics',
        auth
      })

      expect(response.statusCode).toBe(StatusCodes.OK)
      expect(response.headers['content-type']).toContain('text/html')

      const $heading1 = container.getByRole('heading', { level: 1 })
      expect($heading1).toHaveTextContent('Defra Form Diagnostics')

      const $heading2 = container.getByRole('heading', {
        level: 2,
        name: 'Form diagnostics'
      })
      expect($heading2).toHaveClass('govuk-heading-l')

      const $button = container.getByRole('button', {
        name: 'Generate diagnostics'
      })
      expect($button).toBeInTheDocument()

      const $backLink = container.getByRole('link', {
        name: 'Back to admin tools home'
      })
      expect($backLink).toHaveAttribute('href', '/admin/index')

      expect(generateDiagnosticsForAllForms).not.toHaveBeenCalled()
    })

    test('should return 403 without the forms inspect scope', async () => {
      const response = await server.inject({
        method: 'get',
        url: '/admin/form-diagnostics',
        auth: authAdmin
      })

      expect(response.statusCode).toBe(StatusCodes.FORBIDDEN)
    })
  })

  describe('POST /admin/form-diagnostics', () => {
    test('should start diagnostics and redirect to admin index', async () => {
      jest.mocked(generateDiagnosticsForAllForms).mockResolvedValue()

      const {
        response: { statusCode, headers }
      } = await renderResponse(server, {
        method: 'post',
        url: '/admin/form-diagnostics',
        auth
      })

      expect(statusCode).toBe(StatusCodes.SEE_OTHER)
      expect(headers.location).toBe('/admin/index')
      expect(generateDiagnosticsForAllForms).toHaveBeenCalledTimes(1)
      expect(generateDiagnosticsForAllForms).toHaveBeenCalledWith(
        auth.credentials.token
      )
    })

    test('should redirect without waiting for diagnostics to finish', async () => {
      // A promise that never settles - the route must not await it
      jest.mocked(generateDiagnosticsForAllForms).mockReturnValue(
        new Promise(() => {
          // Never resolves
        })
      )

      const response = await server.inject({
        method: 'post',
        url: '/admin/form-diagnostics',
        auth
      })

      expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
      expect(response.headers.location).toBe('/admin/index')
    })

    test('should return 403 without the regenerate metrics scope', async () => {
      const response = await server.inject({
        method: 'post',
        url: '/admin/form-diagnostics',
        auth: authAdmin
      })

      expect(response.statusCode).toBe(StatusCodes.FORBIDDEN)
      expect(generateDiagnosticsForAllForms).not.toHaveBeenCalled()
    })
  })
})

/**
 * @import { Server } from '@hapi/hapi'
 */
