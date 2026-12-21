import { FormAdapterSubmissionSchemaVersion } from '@defra/forms-engine-plugin/types'
import { FormStatus, SchemaVersion } from '@defra/forms-model'
import { buildDefinition } from '@defra/forms-model/stubs'

import config from '~/src/config.js'
import { createServer } from '~/src/createServer.js'
import * as fetch from '~/src/lib/fetch.js'
import * as forms from '~/src/lib/forms.js'
import { existsSecret } from '~/src/lib/secrets.js'
import { auth } from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/lib/secrets.js')

describe('Forms library routes', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  const now = new Date()
  const authorId = 'f50ceeed-b7a4-47cf-a498-094efc99f8bc'
  const authorDisplayName = 'Enrique Chase'

  /**
   * @satisfies {FormMetadataAuthor}
   */
  const author = {
    id: authorId,
    displayName: authorDisplayName
  }

  /**
   * @satisfies {FormMetadata}
   */
  const formMetadata = {
    id: '661e4ca5039739ef2902b214',
    slug: 'my-form-slug',
    title: 'Test form',
    organisation: 'Defra',
    teamName: 'Defra Forms',
    teamEmail: 'defraforms@defra.gov.uk',
    draft: {
      createdAt: now,
      createdBy: author,
      updatedAt: now,
      updatedBy: author
    },
    createdAt: now,
    createdBy: author,
    updatedAt: now,
    updatedBy: author
  }

  /**
   * @satisfies {FormDefinition}
   */
  const formDefinition = {
    name: 'Test form',
    pages: [],
    conditions: [],
    sections: [],
    lists: []
  }

  describe('Forms library routes (mocked forms functions)', () => {
    beforeEach(() => {
      jest.spyOn(forms, 'list')
      jest.spyOn(forms, 'get')
      jest.spyOn(forms, 'getDraftFormDefinition')
      jest.mocked(existsSecret).mockResolvedValue({
        exists: false,
        createdAt: undefined,
        updatedAt: undefined
      })
    })

    afterEach(() => {
      jest.restoreAllMocks()
      jest.clearAllMocks()
    })

    it('Forms library list page without pagination data', async () => {
      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [formMetadata],
        meta: {}
      })

      const options = {
        method: 'GET',
        url: '/library',
        auth
      }

      const { container } = await renderResponse(server, options)

      const $heading = container.getByRole('heading', {
        name: 'Forms library',
        level: 1
      })

      expect($heading).toBeInTheDocument()

      const $tableCells = document.querySelectorAll('td.govuk-table__cell')
      expect($tableCells[0].textContent?.trim()).toContain(formMetadata.title)

      const $pagination = document.querySelector('.govuk-pagination')
      expect($pagination).not.toBeInTheDocument()
    })

    it('Forms library list page with pagination data', async () => {
      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [formMetadata],
        meta: {
          pagination: {
            page: 1,
            perPage: 10,
            totalPages: 3,
            totalItems: 25
          }
        }
      })

      const options = {
        method: 'GET',
        url: '/library?page=1&perPage=10',
        auth
      }

      await renderResponse(server, options)

      const $pagination = document.querySelector('.govuk-pagination')
      expect($pagination).toBeInTheDocument()

      const $pages = $pagination?.querySelectorAll('.govuk-pagination__item')
      expect($pages).toHaveLength(3)

      expect($pages?.[0].textContent?.trim()).toBe('1')
      expect($pages?.[0].classList).toContain('govuk-pagination__item--current')

      expect($pages?.[1].textContent?.trim()).toBe('2')
      expect($pages?.[1].classList).not.toContain(
        'govuk-pagination__item--current'
      )

      expect($pages?.[2].textContent?.trim()).toBe('3')
      expect($pages?.[2].classList).not.toContain(
        'govuk-pagination__item--current'
      )
    })

    it('Forms library list page with pagination - middle page', async () => {
      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [formMetadata],
        meta: {
          pagination: {
            page: 2,
            perPage: 10,
            totalPages: 3,
            totalItems: 25
          }
        }
      })

      const options = {
        method: 'GET',
        url: '/library?page=2&perPage=10',
        auth
      }

      await renderResponse(server, options)

      const $pagination = document.querySelector('.govuk-pagination')
      expect($pagination).toBeInTheDocument()

      const $pages = $pagination?.querySelectorAll('.govuk-pagination__item')
      expect($pages).toHaveLength(3)

      expect($pages?.[0].textContent?.trim()).toBe('1')
      expect($pages?.[0].classList).not.toContain(
        'govuk-pagination__item--current'
      )

      expect($pages?.[1].textContent?.trim()).toBe('2')
      expect($pages?.[1].classList).toContain('govuk-pagination__item--current')

      expect($pages?.[2].textContent?.trim()).toBe('3')
      expect($pages?.[2].classList).not.toContain(
        'govuk-pagination__item--current'
      )
    })

    it('Forms library list page with pagination - last page', async () => {
      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [formMetadata],
        meta: {
          pagination: {
            page: 3,
            perPage: 10,
            totalPages: 3,
            totalItems: 25
          }
        }
      })

      const options = {
        method: 'GET',
        url: '/library?page=3&perPage=10',
        auth
      }

      await renderResponse(server, options)

      const $pagination = document.querySelector('.govuk-pagination')
      expect($pagination).toBeInTheDocument()

      const $pages = $pagination?.querySelectorAll('.govuk-pagination__item')
      expect($pages).toHaveLength(3)

      expect($pages?.[0].textContent?.trim()).toBe('1')
      expect($pages?.[0].classList).not.toContain(
        'govuk-pagination__item--current'
      )

      expect($pages?.[1].textContent?.trim()).toBe('2')
      expect($pages?.[1].classList).not.toContain(
        'govuk-pagination__item--current'
      )

      expect($pages?.[2].textContent?.trim()).toBe('3')
      expect($pages?.[2].classList).toContain('govuk-pagination__item--current')
    })

    it('Forms library list page redirects if page exceeds totalPages', async () => {
      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [],
        meta: {
          pagination: {
            page: 5,
            perPage: 10,
            totalPages: 3,
            totalItems: 25
          }
        }
      })

      const options = {
        method: 'GET',
        url: '/library?page=5&perPage=10',
        auth
      }

      const response = await server.inject(options)

      expect(response.statusCode).toBe(302)
      expect(response.headers.location).toBe('/library?page=1&perPage=10')
    })

    it('Forms library list page', async () => {
      const { title } = formMetadata

      jest.mocked(forms.list).mockResolvedValueOnce({
        data: [formMetadata],
        meta: {}
      })

      const options = {
        method: 'GET',
        url: '/library',
        auth
      }

      const { container } = await renderResponse(server, options)

      const $heading = container.getByRole('heading', {
        name: 'Forms library',
        level: 1
      })

      const $tables = container.getAllByRole('table')

      expect($heading).toHaveClass('app-masthead__heading')
      expect($tables[0]).toContainHTML(
        `<td class="govuk-table__cell">${title}</td>`
      )
    })

    it('Form editor page', async () => {
      jest.mocked(forms.get).mockResolvedValueOnce(formMetadata)
      jest
        .mocked(forms.getDraftFormDefinition)
        .mockResolvedValueOnce(formDefinition)

      const options = {
        method: 'get',
        url: '/library/my-form-slug/editor',
        auth
      }

      await renderResponse(server, options)

      const $editor = document.querySelector('.app-form-editor')
      const $metadata = document.querySelector('.app-form-metadata')
      const $definition = document.querySelector('.app-form-definition')

      expect($editor).toHaveAttribute('data-preview-url', config.previewUrl)

      expect(
        $metadata?.textContent && JSON.parse($metadata.textContent)
      ).toMatchObject({
        ...formMetadata,
        draft: {
          ...formMetadata.draft,
          // Dates in JSON are stringified
          createdAt: now.toISOString(),
          updatedAt: now.toISOString()
        },
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      })

      expect(
        $definition?.textContent && JSON.parse($definition.textContent)
      ).toMatchObject(formDefinition)
    })

    it('Form overview has draft buttons and an offline button in side bar', async () => {
      jest.mocked(forms.get).mockResolvedValueOnce({
        ...formMetadata,
        // Switch draft with live for test
        live: formMetadata.draft,
        draft: undefined
      })

      const options = {
        method: 'get',
        url: '/library/my-form-slug',
        auth
      }

      await renderResponse(server, options)

      const $card = document.querySelector('aside.app-form-card')
      const $buttons = $card?.querySelectorAll('.govuk-button')

      expect($buttons).toHaveLength(2)
      expect($buttons?.[0]).toHaveTextContent('Create draft to edit')
      expect($buttons?.[1]).toHaveTextContent('Take form offline')
    })

    it('Form overview has live buttons in side bar', async () => {
      jest.mocked(forms.get).mockResolvedValueOnce(formMetadata)
      jest
        .mocked(forms.getDraftFormDefinition)
        .mockResolvedValueOnce(buildDefinition({ schema: SchemaVersion.V2 }))

      const options = {
        method: 'get',
        url: '/library/my-form-slug',
        auth
      }

      await renderResponse(server, options)

      const $card = document.querySelector('aside.app-form-card')
      const $buttons = $card?.querySelectorAll('.govuk-button')

      expect($buttons).toHaveLength(2)
      expect($buttons?.[0]).toHaveTextContent('Edit draft')
      expect($buttons?.[1]).toHaveTextContent('Make draft live')
    })
  })

  describe('Forms functions', () => {
    describe('list', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch list of forms with pagination', async () => {
        const options = { page: 2, perPage: 10 }
        const mockResponse = {
          data: [formMetadata],
          meta: {
            pagination: {
              page: 2,
              perPage: 10,
              totalPages: 3,
              totalItems: 25
            }
          }
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)

        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls

        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        expect(calledUrl.searchParams.get('page')).toBe('2')
        expect(calledUrl.searchParams.get('perPage')).toBe('10')

        expect(result).toEqual(mockResponse)
      })

      it('should append pagination parameters when provided', async () => {
        const options = { page: 1, perPage: 24 }
        const mockResponse = {
          data: [formMetadata],
          meta: {}
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)

        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls

        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        expect(calledUrl.searchParams.get('page')).toBe('1')
        expect(calledUrl.searchParams.get('perPage')).toBe('24')

        expect(result).toEqual(mockResponse)
      })

      it('should append sort parameters when provided', async () => {
        const options = {
          page: 1,
          perPage: 10,
          sortBy: 'title',
          order: 'asc'
        }
        const mockResponse = {
          data: [formMetadata],
          meta: {}
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)

        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls

        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        expect(calledUrl.searchParams.get('page')).toBe('1')
        expect(calledUrl.searchParams.get('perPage')).toBe('10')
        expect(calledUrl.searchParams.get('sortBy')).toBe('title')
        expect(calledUrl.searchParams.get('order')).toBe('asc')

        expect(result).toEqual(mockResponse)
      })

      it('should append title parameter when provided', async () => {
        const options = {
          page: 1,
          perPage: 10,
          title: 'Search Term'
        }
        const mockResponse = {
          data: [formMetadata],
          meta: {}
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls
        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        expect(calledUrl.searchParams.get('page')).toBe('1')
        expect(calledUrl.searchParams.get('perPage')).toBe('10')
        expect(calledUrl.searchParams.get('title')).toBe('Search Term')

        expect(result).toEqual(mockResponse)
      })

      it('should append author parameter when provided', async () => {
        const options = {
          page: 1,
          perPage: 10,
          author: authorDisplayName
        }
        const mockResponse = {
          data: [formMetadata],
          meta: {
            pagination: {
              page: 1,
              perPage: 10,
              totalPages: 1,
              totalItems: 1
            }
          }
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls
        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        expect(calledUrl.searchParams.get('author')).toBe(authorDisplayName)
        expect(result).toEqual(mockResponse)
      })

      it('should append organisations parameters when provided', async () => {
        const options = {
          page: 1,
          perPage: 10,
          organisations: ['Defra', 'Environment Agency']
        }
        const mockResponse = {
          data: [formMetadata],
          meta: {
            pagination: {
              page: 1,
              perPage: 10,
              totalPages: 1,
              totalItems: 1
            }
          }
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls
        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        const organisations = calledUrl.searchParams.getAll('organisations')
        expect(organisations).toEqual(['Defra', 'Environment Agency'])
        expect(result).toEqual(mockResponse)
      })

      it('should append status parameters when provided', async () => {
        const options = {
          page: 1,
          perPage: 10,
          status: [FormStatus.Draft, FormStatus.Live]
        }
        const mockResponse = {
          data: [formMetadata],
          meta: {
            pagination: {
              page: 1,
              perPage: 10,
              totalPages: 1,
              totalItems: 1
            }
          }
        }

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: mockResponse
        })

        const result = await forms.list(token, options)

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        /** @type {Array<[URL, object]>} */
        const mockCalls = fetchGetJsonMock.mock.calls
        const calledUrl = /** @type {URL} */ (mockCalls[0][0])

        const statuses = calledUrl.searchParams.getAll('status')
        expect(statuses).toEqual(['draft', 'live'])
        expect(result).toEqual(mockResponse)
      })
    })

    describe('copy', () => {
      const token = auth.credentials.token
      const title = 'Copied form'

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should copy a form', async () => {
        const copiedMetadata = {
          ...formMetadata,
          id: '761e4ca5039739ef2902b215',
          title
        }

        jest.spyOn(fetch, 'postJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: copiedMetadata
        })

        const result = await forms.copy(
          formMetadata,
          FormStatus.Draft,
          title,
          token
        )

        expect(fetch.postJson).toHaveBeenCalledWith(expect.any(URL), {
          payload: { title },
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchPostJsonMock = /** @type {jest.Mock} */ (fetch.postJson)
        const calledUrl = /** @type {URL} */ (
          fetchPostJsonMock.mock.calls[0][0]
        )

        expect(calledUrl.pathname).toBe(
          '/forms/661e4ca5039739ef2902b214/copy/draft'
        )
        expect(result).toEqual(copiedMetadata)
      })
    })

    describe('getLiveFormDefinition', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch form definition by id', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getLiveFormDefinition('form-id', token)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe('/forms/form-id/definition')
        expect(result).toEqual(formDefinition)
      })
    })

    describe('getDraftFormDefinition', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch draft form definition by id', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getDraftFormDefinition('form-id', token)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe('/forms/form-id/definition/draft')
        expect(result).toEqual(formDefinition)
      })
    })

    describe('getDraftFormDefinitionWithLiveFallback', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch the draft definition when draft exists on metadata', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getDraftFormDefinitionWithLiveFallback(
          formMetadata,
          token
        )

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/661e4ca5039739ef2902b214/definition/draft'
        )
        expect(result).toEqual(formDefinition)
      })

      it('should fetch the live definition when no draft exists on metadata', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const metadataWithoutDraft = { ...formMetadata, draft: undefined }
        const result = await forms.getDraftFormDefinitionWithLiveFallback(
          metadataWithoutDraft,
          token
        )

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/661e4ca5039739ef2902b214/definition'
        )
        expect(result).toEqual(formDefinition)
      })
    })

    describe('getFormDefinitionForSubmission', () => {
      const token = auth.credentials.token
      const formId = '69cbf817dfb03f22b7e03242'
      const referenceNumber = 'PDT-UC2-M3A'
      const formSubmissionMeta = {
        schemaVersion: FormAdapterSubmissionSchemaVersion.V1,
        timestamp: new Date('2026-05-18T11:24:20.592Z'),
        referenceNumber,
        formName: 'File upload',
        formId,
        formSlug: 'file-upload',
        status: FormStatus.Draft,
        isPreview: true,
        notificationEmail: 'enrique.chase@defra.gov.uk',
        custom: {
          userConfirmationEmail: 'enrique.chase@defra.gov.uk'
        },
        versionMetadata: {
          versionNumber: 1,
          createdAt: new Date('2026-05-18T11:24:20.592Z')
        }
      }

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch the explicit version if it exists in the submission meta', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getFormDefinitionForSubmission(
          formSubmissionMeta,
          token
        )

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/69cbf817dfb03f22b7e03242/versions/1/definition'
        )
        expect(result).toEqual(formDefinition)
      })

      it('should fetch the draft if no version exists in the submission meta', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getFormDefinitionForSubmission(
          { ...formSubmissionMeta, versionMetadata: undefined },
          token
        )

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/69cbf817dfb03f22b7e03242/definition/draft'
        )
        expect(result).toEqual(formDefinition)
      })

      it('should fetch the live if no version exists in the submission meta', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getFormDefinitionForSubmission(
          {
            ...formSubmissionMeta,
            status: FormStatus.Live,
            versionMetadata: undefined
          },
          token
        )

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/69cbf817dfb03f22b7e03242/definition'
        )
        expect(result).toEqual(formDefinition)
      })
    })

    describe('getFormDefinitionVersion', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch form definition by id', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formDefinition
        })

        const result = await forms.getFormDefinitionVersion('form-id', 1, token)

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe('/forms/form-id/versions/1/definition')
        expect(result).toEqual(formDefinition)
      })
    })

    describe('getFormById', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch form metadata by id', async () => {
        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: formMetadata
        })

        const result = await forms.getFormById(
          '661e4ca5039739ef2902b214',
          token
        )

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe('/forms/661e4ca5039739ef2902b214')
        expect(result).toEqual(formMetadata)
      })
    })

    describe('listFormVersions', () => {
      const token = auth.credentials.token

      beforeEach(() => {
        jest.clearAllMocks()
      })

      it('should fetch versions list by form id', async () => {
        const versions = [
          { versionNumber: 2, createdAt: new Date() },
          { versionNumber: 1, createdAt: new Date() }
        ]

        jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
          /** @type {any} */
          response: {},
          body: { versions }
        })

        const result = await forms.listFormVersions(
          '661e4ca5039739ef2902b214',
          token
        )

        expect(fetch.getJson).toHaveBeenCalledWith(expect.any(URL), {
          headers: { Authorization: `Bearer ${token}` }
        })

        const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
        const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])

        expect(calledUrl.pathname).toBe(
          '/forms/661e4ca5039739ef2902b214/versions'
        )
        expect(result).toEqual(versions)
      })
    })
  })

  describe('deleteDraftOnly', () => {
    it('should call correct url', async () => {
      const mockResponse = {
        data: [formMetadata],
        meta: {}
      }
      jest.spyOn(fetch, 'delJson').mockResolvedValueOnce({
        /** @type { any } */
        response: {},
        body: mockResponse
      })

      await forms.deleteDraftOnly('form-id', 'token')

      const fetchDelJsonMock = /** @type {jest.Mock} */ (fetch.delJson)
      /** @type {Array<[URL, object]>} */
      const mockCalls = fetchDelJsonMock.mock.calls
      const calledUrl = /** @type {URL} */ (mockCalls[0][0])
      expect(calledUrl.href).toBe('http://localhost:3001/forms/form-id/draft')
    })
  })

  describe('listAll', () => {
    it('should fetch all forms across multiple pages as generator', async () => {
      const form1 = { ...formMetadata, id: 'form-1', slug: 'form-1' }
      const form2 = { ...formMetadata, id: 'form-2', slug: 'form-2' }
      const form3 = { ...formMetadata, id: 'form-3', slug: 'form-3' }

      // Mock responses for 3 pages
      jest
        .spyOn(fetch, 'getJson')
        .mockResolvedValueOnce({
          body: { data: [form1, form2], meta: { total: 3 } },
          /** @type { any } */
          response: {}
        })
        .mockResolvedValueOnce({
          body: { data: [form3], meta: { total: 3 } },
          /** @type { any } */
          response: {}
        })
        .mockResolvedValueOnce({
          body: { data: [], meta: { total: 0 } },
          /** @type { any } */
          response: {}
        })

      const result = await forms.listAll('test-token')

      expect(result).toEqual([form1, form2, form3])
      expect(result).toHaveLength(3)
    })

    it('should return empty array when no forms available', async () => {
      jest.spyOn(fetch, 'getJson').mockResolvedValueOnce({
        body: { data: [], meta: { total: 0 } },
        /** @type { any } */
        response: {}
      })

      const result = await forms.listAll('test-token')

      expect(result).toEqual([])
    })

    it('should pass options through to list function', async () => {
      const form1 = { ...formMetadata, id: 'form-1', slug: 'form-1' }

      jest
        .spyOn(fetch, 'getJson')
        .mockResolvedValueOnce({
          body: { data: [form1], meta: { total: 1 } },
          /** @type { any } */
          response: {}
        })
        .mockResolvedValueOnce({
          body: { data: [], meta: { total: 0 } },
          /** @type { any } */
          response: {}
        })

      const filters = { title: 'test' }
      const result = await forms.listAll('test-token', filters)

      expect(result).toEqual([form1])

      const fetchGetJsonMock = /** @type {jest.Mock} */ (fetch.getJson)
      const calledUrl = /** @type {URL} */ (fetchGetJsonMock.mock.calls[0][0])
      expect(calledUrl.searchParams.get('title')).toBe('test')
    })
  })

  describe('takeOffline', () => {
    it('should call correct url', async () => {
      const mockResponse = {
        data: [formMetadata],
        meta: {}
      }
      jest.spyOn(fetch, 'patchJson').mockResolvedValueOnce({
        /** @type { any } */
        response: {},
        body: mockResponse
      })

      await forms.takeOffline('form-id', 'token')

      const fetchPatchJsonMock = /** @type {jest.Mock} */ (fetch.patchJson)
      /** @type {Array<[URL, object]>} */
      const mockCalls = fetchPatchJsonMock.mock.calls
      const calledUrl = /** @type {URL} */ (mockCalls[0][0])
      const payloadObj = /** @type {{ payload: object }} */ (mockCalls[0][1])
      expect(calledUrl.href).toBe('http://localhost:3001/forms/form-id')
      expect(payloadObj.payload).toEqual({ offline: true })
    })
  })

  describe('makeOnlineAgain', () => {
    it('should call correct url', async () => {
      const mockResponse = {
        data: [formMetadata],
        meta: {}
      }
      jest.spyOn(fetch, 'patchJson').mockResolvedValueOnce({
        /** @type { any } */
        response: {},
        body: mockResponse
      })

      await forms.makeOnline('form-id', 'token')

      const fetchPatchJsonMock = /** @type {jest.Mock} */ (fetch.patchJson)
      /** @type {Array<[URL, object]>} */
      const mockCalls = fetchPatchJsonMock.mock.calls
      const calledUrl = /** @type {URL} */ (mockCalls[0][0])
      const payloadObj = /** @type {{ payload: object }} */ (mockCalls[0][1])
      expect(calledUrl.href).toBe('http://localhost:3001/forms/form-id')
      expect(payloadObj.payload).toEqual({ offline: false })
    })
  })
})

/**
 * @import { FormDefinition, FormMetadata, FormMetadataAuthor } from '@defra/forms-model'
 * @import { Server } from '@hapi/hapi'
 */
