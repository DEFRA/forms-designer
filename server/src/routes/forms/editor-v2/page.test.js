import { SchemaVersion } from '@defra/forms-model'
import { StatusCodes } from 'http-status-codes'
import Joi from 'joi'

import {
  testFormDefinitionWithAGuidancePage,
  testFormDefinitionWithTwoPagesAndQuestions
} from '~/src/__stubs__/form-definition.js'
import { testFormMetadata } from '~/src/__stubs__/form-metadata.js'
import { createServer } from '~/src/createServer.js'
import { copyPage } from '~/src/lib/editor.js'
import { addErrorsToSession } from '~/src/lib/error-helper.js'
import * as forms from '~/src/lib/forms.js'
import { auth } from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/lib/forms.js')
jest.mock('~/src/lib/error-helper.js')
jest.mock('~/src/lib/editor.js')

/**
 * The session cookie set by the response, so a follow-up request picks up the
 * same session and with it anything flashed to the banner
 * @param {ServerInjectResponse<string>} response
 */
function getCookie(response) {
  const cookies = /** @type {string[]} */ (response.headers['set-cookie'] ?? [])

  return cookies.map((cookie) => cookie.split(';')[0]).join('; ')
}

describe('Editor v2 page routes', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  test('GET - should check correct radio is rendered in the view', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })
    const $legend = container.getByRole('group')
    const $radios = container.getAllByRole('radio')
    const $actions = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Add page')
    expect($legend).toHaveTextContent('What kind of page do you need?')
    expect($radios[0]).toHaveAccessibleName('Question page')
    expect($radios[1]).toHaveAccessibleName('Guidance page')
    expect($actions).toHaveLength(3)
    expect($actions[2]).toHaveTextContent('Save and continue')
  })

  test('POST - should redirect to question if question selected', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page',
      auth,
      payload: { pageType: 'question' }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/new/question/new/type'
    )
  })

  test('POST - should redirect to quidance if guidance selected', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page',
      auth,
      payload: { pageType: 'guidance' }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/new/guidance/new'
    )
  })

  test('POST - should redirect to actual page id if question selected and a page id exists', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/123456',
      auth,
      payload: { pageType: 'question' }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/123456/question/new/type'
    )
  })

  test('POST - should error if no radio selected', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page',
      auth,
      payload: { pageType: '' }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(headers.location).toBe('/library/my-form-slug/editor-v2/page')
    expect(addErrorsToSession).toHaveBeenCalledWith(
      expect.anything(),
      'pageValidationFailure',
      new Joi.ValidationError('Select a page type', [], undefined)
    )
  })

  test('GET copy-confirmation - should render the copy confirmation page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithTwoPagesAndQuestions)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p2/copy-confirmation',
      auth
    }

    const { container, response } = await renderResponse(server, options)

    expect(response.statusCode).toBe(StatusCodes.OK)
    expect(
      container.getByText('Are you sure you want to copy Page 2, "Page two"?')
    ).toBeInTheDocument()
    expect(
      container.getByRole('button', { name: 'Copy page' })
    ).toBeInTheDocument()
  })

  test('POST copy-confirmation - should copy the page and redirect to the new page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithTwoPagesAndQuestions)
    jest.mocked(copyPage).mockResolvedValueOnce('p1')

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p2/copy-confirmation',
      auth,
      payload: { copyTitle: 'Page two (copy)' }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/p1/questions'
    )
    expect(copyPage).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p2',
      'Page two (copy)'
    )
  })

  test('POST copy-confirmation - should show the copied guidance page with a success banner', async () => {
    jest.mocked(forms.get).mockResolvedValue(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValue(testFormDefinitionWithAGuidancePage)
    jest.mocked(copyPage).mockResolvedValueOnce('p1')

    const { response } = await renderResponse(server, {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/source/copy-confirmation',
      auth,
      payload: { copyTitle: 'Page one (copy)' }
    })

    const guidanceUrl = '/library/my-form-slug/editor-v2/page/p1/guidance/c1'
    expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(response.headers.location).toBe(guidanceUrl)

    const { container } = await renderResponse(server, {
      method: 'get',
      url: guidanceUrl,
      auth,
      headers: { cookie: getCookie(response) }
    })

    const $banner = container.getByRole('alert')
    expect($banner).toHaveTextContent('Page copied')
    expect($banner).toHaveTextContent(
      'Rename it so it is clear what the page is for.'
    )
  })

  test('POST copy-confirmation - should go to the page list if the new page cannot be found', async () => {
    jest.mocked(forms.get).mockResolvedValue(testFormMetadata)
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValue({
      ...testFormDefinitionWithTwoPagesAndQuestions,
      schema: SchemaVersion.V2
    })
    jest.mocked(copyPage).mockResolvedValueOnce('removed-page')

    const { response } = await renderResponse(server, {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p2/copy-confirmation',
      auth,
      payload: { copyTitle: 'Page two (copy)' }
    })

    expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
    const pagesUrl = '/library/my-form-slug/editor-v2/pages'
    expect(response.headers.location).toBe(pagesUrl)

    const { container } = await renderResponse(server, {
      method: 'get',
      url: pagesUrl,
      auth,
      headers: { cookie: getCookie(response) }
    })

    expect(container.getByRole('alert')).toHaveTextContent(
      /^\s*Success\s+Page copied\s*$/
    )
  })

  test('POST copy-confirmation - should reject a payload without a copy title', async () => {
    jest.mocked(copyPage).mockClear()

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p2/copy-confirmation',
      auth,
      payload: {}
    }

    const {
      response: { statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.BAD_REQUEST)
    expect(copyPage).not.toHaveBeenCalled()
  })
})

/**
 * @import { Server, ServerInjectResponse } from '@hapi/hapi'
 */
