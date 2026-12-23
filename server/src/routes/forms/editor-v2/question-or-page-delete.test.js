import {
  FormDefinitionError,
  FormDefinitionErrorType
} from '@defra/forms-model'
import Boom from '@hapi/boom'
import { StatusCodes } from 'http-status-codes'

import {
  testFormDefinitionWithAGuidancePage,
  testFormDefinitionWithNoQuestions,
  testFormDefinitionWithPayment,
  testFormDefinitionWithSinglePage,
  testFormDefinitionWithTwoPagesAndQuestions,
  testFormDefinitionWithTwoQuestions
} from '~/src/__stubs__/form-definition.js'
import { testFormMetadata } from '~/src/__stubs__/form-metadata.js'
import { createServer } from '~/src/createServer.js'
import { deletePage, deleteQuestion } from '~/src/lib/editor.js'
import * as forms from '~/src/lib/forms.js'
import { deletePaymentSecret, existsSecret } from '~/src/lib/secrets.js'
import { cleanupPaymentKeys } from '~/src/routes/forms/editor-v2/question-or-page-delete.js'
import { auth } from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/lib/forms.js')
jest.mock('~/src/lib/editor.js')
jest.mock('~/src/lib/secrets.js')

describe('Editor v2 question delete routes', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  test('GET - should render correct content in the view when deleting a page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })

    const $subHeadings = container.getAllByRole('heading', { level: 2 })

    const $buttons = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Test form')
    expect($subHeadings[0]).toHaveTextContent(
      'Are you sure you want to delete this page?'
    )
    expect($buttons[2]).toHaveAccessibleName('Delete page')
    expect($buttons[3]).toHaveAccessibleName('Cancel')
    expect($buttons[3]).toHaveAttribute(
      'href',
      '/library/my-form-slug/editor-v2/page/p1/questions'
    )
  })

  test('GET - should show HTML in the page title as text', async () => {
    const title = "<img src=x onerror=alert('R4')>"
    const [firstPage, ...otherPages] = testFormDefinitionWithSinglePage.pages

    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValueOnce({
      ...testFormDefinitionWithSinglePage,
      pages: [{ ...firstPage, title }, ...otherPages]
    })

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const { container, document } = await renderResponse(server, options)

    expect(document.querySelector('[onerror]')).toBeNull()
    expect(container.getByText(title)).toBeInTheDocument()
  })

  test('GET - should render correct content in the view when deleting a question', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithTwoQuestions)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/q1',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })

    const $subHeadings = container.getAllByRole('heading', { level: 2 })

    const $buttons = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Test form')
    expect($subHeadings[0]).toHaveTextContent(
      'Are you sure you want to delete this question?'
    )
    expect($buttons[2]).toHaveAccessibleName('Delete question')
    expect($buttons[3]).toHaveAccessibleName('Cancel')
    expect($buttons[3]).toHaveAttribute(
      'href',
      '/library/my-form-slug/editor-v2/page/p1/question/q1/details'
    )
  })

  test('GET - should render correct content in the view when deleting the only question on a page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/c1',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })

    const $subHeadings = container.getAllByRole('heading', { level: 2 })

    const $buttons = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Test form')
    expect($subHeadings[0]).toHaveTextContent(
      'Are you sure you want to delete this page?'
    )
    expect($buttons[2]).toHaveAccessibleName('Delete page')
    expect($buttons[3]).toHaveAccessibleName('Cancel')
    expect($buttons[3]).toHaveAttribute(
      'href',
      '/library/my-form-slug/editor-v2/page/p1/question/c1/details'
    )
  })

  test('GET - should render correct content in the view when deleting a guidance page', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithAGuidancePage)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/c1',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })

    const $subHeadings = container.getAllByRole('heading', { level: 2 })

    const $buttons = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Test form')
    expect($subHeadings[0]).toHaveTextContent(
      'Are you sure you want to delete this page?'
    )
    expect($buttons[2]).toHaveAccessibleName('Delete page')
    expect($buttons[3]).toHaveAccessibleName('Cancel')
    expect($buttons[3]).toHaveAttribute(
      'href',
      '/library/my-form-slug/editor-v2/page/p1/guidance/c1'
    )
  })

  test('GET - should render correct content in the view when a page has no components', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    const definition = structuredClone(testFormDefinitionWithNoQuestions)
    // @ts-expect-error - coerce types
    delete definition.pages[0].next
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValueOnce(definition)

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })

    const $subHeadings = container.getAllByRole('heading', { level: 2 })

    const $buttons = container.getAllByRole('button')

    expect($mainHeading).toHaveTextContent('Test form')
    expect($subHeadings[0]).toHaveTextContent(
      'Are you sure you want to delete this page?'
    )
    expect($buttons[2]).toHaveAccessibleName('Delete page')
    expect($buttons[3]).toHaveAccessibleName('Cancel')
    expect($buttons[3]).toHaveAttribute(
      'href',
      '/library/my-form-slug/editor-v2/page/p1/questions'
    )
  })

  test('GET - should handle badRequestErrorList from session flash messages', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    const mockFlashMessages = [
      { text: 'Error message 1', href: '#field1' },
      { text: 'Error message 2', href: '#field2' }
    ]

    const options = {
      method: 'get',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth: {
        ...auth,
        credentials: {
          ...auth.credentials,
          yar: {
            id: 'session-id',
            flash: jest.fn().mockReturnValue(mockFlashMessages)
          }
        }
      }
    }

    const { container } = await renderResponse(server, options)

    const $mainHeading = container.getByRole('heading', { level: 1 })
    expect($mainHeading).toHaveTextContent('Test form')
  })

  test('POST - should delete page and redirect to pages list', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(deletePage).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p1',
      testFormDefinitionWithSinglePage
    )
    expect(headers.location).toBe('/library/my-form-slug/editor-v2/pages')
  })

  test('POST - should delete page, delete payment secret, and redirect to pages list', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithPayment)
    jest
      .mocked(existsSecret)
      .mockResolvedValueOnce({
        exists: true,
        createdAt: undefined,
        updatedAt: undefined
      })
      .mockResolvedValueOnce({
        exists: true,
        createdAt: undefined,
        updatedAt: undefined
      })

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(deletePage).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p1',
      testFormDefinitionWithPayment
    )
    // Should have deleted TEST and PENDING keys
    expect(deletePaymentSecret).toHaveBeenCalledTimes(2)
    expect(headers.location).toBe('/library/my-form-slug/editor-v2/pages')
  })

  test('POST - should delete question and redirect to pages list', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    const definition = structuredClone(
      testFormDefinitionWithTwoPagesAndQuestions
    )
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValueOnce(definition)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/q1',
      auth
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(deleteQuestion).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p1',
      'q1',
      definition
    )
    expect(headers.location).toBe('/library/my-form-slug/editor-v2/pages')
  })

  test('POST - should delete whole page if only a single question and redirect to pages list', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    const definition = structuredClone(testFormDefinitionWithSinglePage)
    jest.mocked(forms.getDraftFormDefinition).mockResolvedValueOnce(definition)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/c1',
      auth
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(deleteQuestion).not.toHaveBeenCalled()
    expect(deletePage).toHaveBeenCalledWith(
      testFormMetadata.id,
      expect.anything(),
      'p1',
      definition
    )
    expect(headers.location).toBe('/library/my-form-slug/editor-v2/pages')
  })

  test('POST - should handle error when deleting page with component referenced in condition', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    const cause = [
      {
        id: FormDefinitionError.RefConditionComponentId,
        type: FormDefinitionErrorType.Ref,
        detail: { path: ['conditions', 0, 'items', 0, 'componentId'] },
        message: '"conditions[0].items[0].componentId" must be [ref:root:pages]'
      }
    ]

    const refComponentError = Boom.badRequest(
      'component referenced in condition'
    )
    refComponentError.data = { error: 'InvalidFormDefinitionError', cause }

    jest.mocked(deletePage).mockRejectedValueOnce(refComponentError)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth,
      headers: {
        referer: '/library/my-form-slug/editor-v2/page/p1/delete'
      }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/p1/delete'
    )
  })

  test('POST - should handle error when deleting question referenced in condition', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithTwoQuestions)

    const cause = [
      {
        id: FormDefinitionError.RefConditionComponentId,
        type: FormDefinitionErrorType.Ref,
        detail: { path: ['conditions', 0, 'items', 0, 'componentId'] },
        message: '"conditions[0].items[0].componentId" must be [ref:root:pages]'
      }
    ]

    const refComponentError = Boom.badRequest(
      'component referenced in condition'
    )
    refComponentError.data = { error: 'InvalidFormDefinitionError', cause }

    jest.mocked(deleteQuestion).mockRejectedValueOnce(refComponentError)

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete/q1',
      auth,
      headers: {
        referer: '/library/my-form-slug/editor-v2/page/p1/delete/q1'
      }
    }

    const {
      response: { headers, statusCode }
    } = await renderResponse(server, options)

    expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
    expect(headers.location).toBe(
      '/library/my-form-slug/editor-v2/page/p1/delete/q1'
    )
  })

  test('POST - should re-throw non RefConditionComponentId errors', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(testFormMetadata)
    jest
      .mocked(forms.getDraftFormDefinition)
      .mockResolvedValueOnce(testFormDefinitionWithSinglePage)

    jest.mocked(deletePage).mockRejectedValueOnce(Boom.badRequest('Bad'))

    const options = {
      method: 'post',
      url: '/library/my-form-slug/editor-v2/page/p1/delete',
      auth
    }

    const { response } = await renderResponse(server, options)

    expect(response.statusCode).toBe(StatusCodes.BAD_REQUEST)
  })

  describe('cleanupPaymentKeys', () => {
    test('should delete TEST key only', async () => {
      jest
        .mocked(existsSecret)
        .mockResolvedValueOnce({
          exists: true,
          createdAt: undefined,
          updatedAt: undefined
        })
        .mockResolvedValueOnce({
          exists: false,
          createdAt: undefined,
          updatedAt: undefined
        })
      await cleanupPaymentKeys('form-id-1', 'token')
      expect(existsSecret).toHaveBeenCalledTimes(2)
      expect(deletePaymentSecret).toHaveBeenCalledTimes(1)
      expect(deletePaymentSecret).toHaveBeenCalledWith(
        'form-id-1',
        'payment-test-api-key',
        'token'
      )
    })

    test('should delete TEST key and PENDING key', async () => {
      jest
        .mocked(existsSecret)
        .mockResolvedValueOnce({
          exists: true,
          createdAt: undefined,
          updatedAt: undefined
        })
        .mockResolvedValueOnce({
          exists: true,
          createdAt: undefined,
          updatedAt: undefined
        })
      await cleanupPaymentKeys('form-id-1', 'token')
      expect(existsSecret).toHaveBeenCalledTimes(2)
      expect(deletePaymentSecret).toHaveBeenCalledTimes(2)
      expect(deletePaymentSecret).toHaveBeenNthCalledWith(
        1,
        'form-id-1',
        'payment-test-api-key',
        'token'
      )
      expect(deletePaymentSecret).toHaveBeenNthCalledWith(
        2,
        'form-id-1',
        'payment-live-api-key-pending',
        'token'
      )
    })

    test('should not delete any keys as none exist', async () => {
      jest
        .mocked(existsSecret)
        .mockResolvedValueOnce({
          exists: false,
          createdAt: undefined,
          updatedAt: undefined
        })
        .mockResolvedValueOnce({
          exists: false,
          createdAt: undefined,
          updatedAt: undefined
        })
      await cleanupPaymentKeys('form-id-1', 'token')
      expect(existsSecret).toHaveBeenCalledTimes(2)
      expect(deletePaymentSecret).not.toHaveBeenCalled()
    })
  })
})

/**
 * @import { Server } from '@hapi/hapi'
 */
