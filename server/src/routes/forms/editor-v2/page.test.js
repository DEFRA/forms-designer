import { StatusCodes } from 'http-status-codes'
import Joi from 'joi'

import { testFormDefinitionWithTwoPagesAndQuestions } from '~/src/__stubs__/form-definition.js'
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

  test('GET copy-confirmation - should show HTML in the page title as text', async () => {
    const title = "<img src=x onerror=alert('R4')> & more"
    const [firstPage, secondPage, ...otherPages] =
      testFormDefinitionWithTwoPagesAndQuestions.pages

    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValueOnce({
      ...testFormDefinitionWithTwoPagesAndQuestions,
      pages: [firstPage, { ...secondPage, title }, ...otherPages]
    })

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p2/copy-confirmation',
      auth
    }

    const { container, document } = await renderResponse(server, options)

    expect(document.querySelector('[onerror]')).toBeNull()
    expect(
      container.getByText(`Are you sure you want to copy Page 2, "${title}"?`)
    ).toBeInTheDocument()
    expect(
      container.getByText(
        `A copy will be added after this page and named "${title} (copy)".`
      )
    ).toBeInTheDocument()
    // The title is only escaped for display, so the copy keeps the original text
    expect(document.querySelector('input[name="copyTitle"]')).toHaveValue(
      `${title} (copy)`
    )
  })

  test('POST copy-confirmation - should copy the page and redirect to the new page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest.mocked(copyPage).mockResolvedValueOnce('new-page-id')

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
      '/library/my-form-slug/editor-v2/page/new-page-id/questions'
    )
    expect(copyPage).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p2',
      'Page two (copy)'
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
 * @import { Server } from '@hapi/hapi'
 */
