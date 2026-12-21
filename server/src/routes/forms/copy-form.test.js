import { FormStatus } from '@defra/forms-model'
import Boom from '@hapi/boom'
import { StatusCodes } from 'http-status-codes'

import { createServer } from '~/src/createServer.js'
import * as forms from '~/src/lib/forms.js'
import { auth } from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/lib/forms.js')

describe('Form copy routes', () => {
  /** @type {Server} */
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  beforeEach(() => {
    jest.resetAllMocks()
  })

  const now = new Date()
  const author = {
    id: '1234',
    displayName: 'Joe Bloggs'
  }
  const metadata = {
    id: '1234',
    slug: 'my-form',
    title: 'My form',
    organisation: 'Defra',
    teamName: 'Forms',
    teamEmail: 'forms@defra.gov.uk',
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

  test.each([FormStatus.Draft, FormStatus.Live])(
    'GET /library/my-form/copy/%s renders the copy form',
    async (status) => {
      jest.mocked(forms.get).mockResolvedValueOnce(metadata)

      const { container } = await renderResponse(server, {
        method: 'GET',
        url: `/library/my-form/copy/${status}`,
        auth
      })

      expect(
        container.getByRole('heading', {
          name: 'My form Make a copy of this form',
          level: 1
        })
      ).toBeInTheDocument()
      expect(
        container.getByRole('textbox', { name: 'Name of the new form' })
      ).toHaveValue('My form (copy)')
      expect(forms.get).toHaveBeenCalledWith('my-form', auth.credentials.token)
    }
  )

  test('POST copies the form and redirects to the copied form', async () => {
    jest
      .mocked(forms.get)
      .mockRejectedValueOnce(Boom.notFound('Form not found'))
      .mockResolvedValueOnce(metadata)
    jest.mocked(forms.copy).mockResolvedValueOnce({
      ...metadata,
      id: '5678',
      slug: 'copied-form',
      title: 'Copied form'
    })

    const response = await server.inject({
      method: 'POST',
      url: `/library/my-form/copy/${FormStatus.Draft}`,
      auth,
      payload: {
        title: 'Copied form'
      }
    })

    expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(response.headers.location).toBe('/library/copied-form')
    expect(forms.get).toHaveBeenNthCalledWith(
      1,
      'copied-form',
      auth.credentials.token
    )
    expect(forms.get).toHaveBeenNthCalledWith(
      2,
      'my-form',
      auth.credentials.token
    )
    expect(forms.copy).toHaveBeenCalledWith(
      metadata,
      FormStatus.Draft,
      'Copied form',
      auth.credentials.token
    )
  })

  test('POST redirects back without copying when the title already exists', async () => {
    jest.mocked(forms.get).mockResolvedValueOnce(metadata)

    const response = await server.inject({
      method: 'POST',
      url: `/library/my-form/copy/${FormStatus.Draft}`,
      auth,
      payload: {
        title: 'My form'
      }
    })

    expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(response.headers.location).toBe(
      `/library/my-form/copy/${FormStatus.Draft}`
    )
    expect(forms.copy).not.toHaveBeenCalled()
  })

  test('POST redirects back with validation errors when title is empty', async () => {
    const response = await server.inject({
      method: 'POST',
      url: `/library/my-form/copy/${FormStatus.Draft}`,
      auth,
      payload: {
        title: ''
      }
    })

    expect(response.statusCode).toBe(StatusCodes.SEE_OTHER)
    expect(response.headers.location).toBe(
      `/library/my-form/copy/${FormStatus.Draft}`
    )
    expect(forms.get).not.toHaveBeenCalled()
    expect(forms.copy).not.toHaveBeenCalled()
  })
})

/**
 * @import { Server } from '@hapi/hapi'
 */
