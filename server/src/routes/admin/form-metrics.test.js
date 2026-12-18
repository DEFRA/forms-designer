import {
  FormMetricType,
  FormStatus,
  FunctionalAreaType
} from '@defra/forms-model'
import { format } from 'date-fns'
import { StatusCodes } from 'http-status-codes'

import { createServer } from '~/src/createServer.js'
import {
  getDrilldownMetrics,
  getFormMetrics,
  getFunctionalAreaMetrics,
  regenerateMetrics
} from '~/src/lib/metrics.js'
import { publishPlatformMetricsDownloadRequestedEvent } from '~/src/messaging/publish.js'
import { getMetricsAsExcel } from '~/src/models/admin/metrics-excel.js'
import {
  buildQueryFromPayload,
  getCachedMetrics
} from '~/src/routes/admin/form-metrics.js'
import { authSuperAdmin as auth } from '~/test/fixtures/auth.js'
import { renderResponse } from '~/test/helpers/component-helpers.js'

jest.mock('~/src/lib/metrics.js')
jest.mock('~/src/messaging/publish.js')
jest.mock('~/src/models/admin/metrics-excel.js')

describe('Form metrics routes', () => {
  /** @type {Server} */
  let server

  /** @type {jest.Mock | undefined} */
  let yarGetMock

  beforeAll(async () => {
    server = await createServer()

    // Allow individual tests to stub request.yar.get without touching real session storage
    server.ext('onPreHandler', (request, h) => {
      if (yarGetMock) {
        request.yar.get = yarGetMock
      }
      return h.continue
    })

    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    jest.clearAllMocks()
    yarGetMock = undefined
  })

  describe('form-metrics', () => {
    describe('display and filter form metrics', () => {
      test('should redirect if no radio option supplied', async () => {
        const options = {
          method: 'get',
          url: '/admin/form-metrics/form-activity',
          auth
        }

        const {
          response: { statusCode, headers }
        } = await renderResponse(server, options)

        expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(headers.location).toBe('/admin/form-metrics/form-activity/all')
      })

      test('should restore user filter', async () => {
        yarGetMock = jest
          .fn()
          .mockReturnValue('?searchText=test+search&showFilter=Y')

        const options = {
          method: 'get',
          url: '/admin/form-metrics/form-activity/all?restoreFilter=Y',
          auth
        }

        const {
          response: { statusCode, headers }
        } = await renderResponse(server, options)

        expect(yarGetMock).toHaveBeenCalledWith('metrics-filter-all')
        expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(headers.location).toBe(
          '/admin/form-metrics/form-activity/all?searchText=test+search&showFilter=Y'
        )
      })

      test('should restore an empty filter when no saved filter exists', async () => {
        yarGetMock = jest.fn().mockReturnValue(undefined)

        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/form-activity/cy?restoreFilter=Y',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(response.headers.location).toBe(
          '/admin/form-metrics/form-activity/cy'
        )
      })

      test('should render report form with form activity', async () => {
        const mockMetrics = {
          overview: /** @type {FormOverviewMetric[]} */ ([
            {
              type: FormMetricType.OverviewMetric,
              formId: 'test-form-id',
              formStatus: FormStatus.Draft,
              summaryMetrics: {
                name: 'Test Form',
                slug: 'test-form',
                organisation: 'Test organisation',
                features: []
              },
              featureMetrics: {
                features: new Map(),
                formStructure: new Map(),
                questionTypes: new Map()
              },
              submissionsCount: 3,
              updatedAt: new Date('2026-01-01T00:00:00.000Z')
            }
          ]),
          totals: /** @type {FormTotalsMetric} */ ({
            type: FormMetricType.TotalsMetric,
            last7Days: {},
            prev7Days: {},
            last30Days: {},
            prev30Days: {},
            lastYear: {},
            prevYear: {},
            allTime: {},
            draftSubmissions: {},
            liveSubmissions: {},
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            earliestDate: new Date('2025-01-01T00:00:00.000Z')
          })
        }
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        const options = {
          method: 'get',
          url: '/admin/form-metrics/form-activity/all',
          auth
        }

        const { response, container } = await renderResponse(server, options)

        const $mastheadHeading = container.getByRole('heading', { level: 1 })
        const $links = container.getAllByRole('link')

        expect($mastheadHeading).toHaveTextContent(
          'Defra Form Designer metrics'
        )
        expect($mastheadHeading).toHaveClass('govuk-heading-xl')

        // Check tab headings and active tab
        expect($links[5]).toHaveTextContent('My account')
        expect($links[6]).toHaveTextContent('Manage users')
        expect($links[7]).toHaveTextContent('Admin tools')
        expect($links[8]).toHaveTextContent('Support')
        expect($links[9]).toHaveTextContent('Back to admin tools')

        expect(response.statusCode).toEqual(StatusCodes.OK)
        expect(response.headers['content-type']).toContain('text/html')
        expect(response.result).toMatchSnapshot()
      })

      test('should request Welsh metrics for a Welsh drilldown', async () => {
        const metrics = {
          overview: [],
          totals: {
            last7Days: {},
            prev7Days: {},
            last30Days: {},
            prev30Days: {},
            allTime: {},
            prevYear: {},
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            earliestDate: new Date('2025-12-01T00:00:00.000Z')
          }
        }
        // @ts-expect-error - partial mock of data
        jest.mocked(getFormMetrics).mockResolvedValueOnce(metrics)
        jest.mocked(getDrilldownMetrics).mockResolvedValueOnce([])

        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/drilldown/last-7-days/Submissions/cy',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.OK)
        expect(getFormMetrics).toHaveBeenCalledWith({ language: 'cy' })
        expect(getDrilldownMetrics).toHaveBeenCalledWith(
          'last7Days',
          'Submissions',
          'cy'
        )
      })

      test('should render report form with component usage', async () => {
        const mockMetrics = {
          overview: /** @type {FormOverviewMetric[]} */ ([
            {
              type: FormMetricType.OverviewMetric,
              formId: 'test-form-id',
              formStatus: FormStatus.Draft,
              summaryMetrics: {
                name: 'Test Form',
                slug: 'test-form',
                organisation: 'Test organisation',
                features: []
              },
              featureMetrics: {
                features: new Map(),
                formStructure: new Map(),
                questionTypes: new Map()
              },
              submissionsCount: 3,
              updatedAt: new Date('2026-01-01T00:00:00.000Z')
            }
          ]),
          totals: /** @type {FormTotalsMetric} */ ({
            type: FormMetricType.TotalsMetric,
            last7Days: {},
            prev7Days: {},
            last30Days: {},
            prev30Days: {},
            lastYear: {},
            prevYear: {},
            allTime: {},
            draftSubmissions: {},
            liveSubmissions: {},
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            earliestDate: new Date('2025-01-01T00:00:00.000Z')
          })
        }
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        const options = {
          method: 'get',
          url: '/admin/form-metrics/component-usage/all',
          auth
        }

        const { response, container } = await renderResponse(server, options)

        const $mastheadHeading = container.getByRole('heading', { level: 1 })
        const $links = container.getAllByRole('link')

        expect($mastheadHeading).toHaveTextContent(
          'Defra Form Designer metrics'
        )
        expect($mastheadHeading).toHaveClass('govuk-heading-xl')

        // Check tab headings and active tab
        expect($links[5]).toHaveTextContent('My account')
        expect($links[6]).toHaveTextContent('Manage users')
        expect($links[7]).toHaveTextContent('Admin tools')
        expect($links[8]).toHaveTextContent('Support')
        expect($links[9]).toHaveTextContent('Back to admin tools')

        expect(response.statusCode).toEqual(StatusCodes.OK)
        expect(response.headers['content-type']).toContain('text/html')
        expect(response.result).toMatchSnapshot()
      })

      test('should request Welsh form metrics for the Welsh activity view', async () => {
        const mockMetrics = {
          overview: [],
          totals: /** @type {FormTotalsMetric} */ ({
            type: FormMetricType.TotalsMetric,
            last7Days: {},
            prev7Days: {},
            last30Days: {},
            prev30Days: {},
            lastYear: {},
            prevYear: {},
            allTime: {},
            draftSubmissions: {},
            liveSubmissions: {},
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            earliestDate: new Date('2025-01-01T00:00:00.000Z')
          })
        }
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/form-activity/cy?searchText=water',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.OK)
        expect(response.result).toContain('Metrics are missing.')
        expect(getFormMetrics).toHaveBeenCalledWith({
          searchText: 'water',
          language: 'cy'
        })
      })

      test('should request and render sign-in metrics', async () => {
        const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          last7Days: {},
          prev7Days: {},
          last30Days: {},
          prev30Days: {},
          allTime: {},
          prevYear: {}
        })
        jest.mocked(getFunctionalAreaMetrics).mockResolvedValueOnce({ totals })

        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/sign-in/all',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.OK)
        expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
          FunctionalAreaType.Signin
        )
        expect(response.result).toContain('Total registrations')
        expect(response.result).toContain('Recovery')
        expect(response.result).toContain('Account recovery journeys')
        expect(response.result).toContain('Account details did not match')
        expect(response.result).toContain('account-recovery-journeys-tooltip')
        expect(response.result).toContain(
          'account-recovery-details-not-matched-tooltip'
        )
      })

      test('should request and render copy-answers metrics', async () => {
        const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
          updatedAt: new Date('2026-01-01T00:00:00.000Z'),
          last7Days: {},
          prev7Days: {},
          last30Days: {},
          prev30Days: {},
          allTime: {},
          prevYear: {}
        })
        jest.mocked(getFunctionalAreaMetrics).mockResolvedValueOnce({ totals })

        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/copy-answers/all',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.OK)
        expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
          FunctionalAreaType.CopyAnswers
        )
        expect(response.result).toContain(
          'Monitor copy answers adoption and submission activity across Defra Forms.'
        )
      })

      test.each([
        {
          tab: 'copy-page',
          area: FunctionalAreaType.CopyPage,
          metricName: 'CopyPage',
          heading: 'Forms that pages were copied from in the last 7 days',
          countColumn: 'Pages copied',
          topFormText: '<strong>3</strong> pages copied',
          hasSourceColumn: false
        },
        {
          tab: 'copy-form',
          area: FunctionalAreaType.CopyForm,
          metricName: 'CopyForm',
          heading: 'Forms that were copied in the last 7 days',
          countColumn: 'Times copied',
          topFormText: '<strong>3</strong> forms copied',
          hasSourceColumn: true
        }
      ])(
        'should request and render $tab metrics using the shared copy activity view',
        async ({
          tab,
          area,
          metricName,
          heading,
          countColumn,
          topFormText,
          hasSourceColumn
        }) => {
          const totals = /** @type {FunctionalAreaTotalsMetric} */ (
            /** @type {unknown} */ ({
              updatedAt: new Date('2026-01-01T00:00:00.000Z'),
              last7Days: {
                [metricName]: {
                  count: 3,
                  countsPerForm: { 'form-1': 3 },
                  countsPerFormStatus: { 'form-1': { live: 3 } }
                }
              },
              prev7Days: {},
              last30Days: {},
              prev30Days: {},
              allTime: {},
              prevYear: {}
            })
          )
          const overview = /** @type {FormOverviewMetric[]} */ (
            /** @type {unknown} */ ([
              {
                formId: 'form-1',
                formStatus: FormStatus.Live,
                summaryMetrics: {
                  name: 'Copied form',
                  slug: 'copied-form',
                  organisation: 'Copy org'
                }
              }
            ])
          )
          jest
            .mocked(getFunctionalAreaMetrics)
            .mockResolvedValueOnce({ totals, overview })

          const { response, container } = await renderResponse(server, {
            method: 'get',
            url: `/admin/form-metrics/${tab}/all`,
            auth
          })

          expect(response.statusCode).toBe(StatusCodes.OK)
          expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(area)
          expect(
            container.getByRole('heading', { level: 2, name: heading })
          ).toBeInTheDocument()
          expect(
            container.getAllByRole('columnheader', { name: countColumn })
          ).toHaveLength(3)
          expect(
            container.queryAllByRole('columnheader', { name: 'Source' })
          ).toHaveLength(hasSourceColumn ? 3 : 0)
          expect(
            container.getAllByRole('link', { name: 'Copied form' })
          ).toHaveLength(1)
          expect(response.result).toContain(topFormText)
        }
      )

      test('should redirect unknown metrics tabs to form activity', async () => {
        const { response } = await renderResponse(server, {
          method: 'get',
          url: '/admin/form-metrics/unknown/all',
          auth
        })

        expect(response.statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(response.headers.location).toBe(
          '/admin/form-metrics/form-activity/all'
        )
      })

      test('should render report for drilldown', async () => {
        const mockMetrics = {
          overview: [],
          totals: {
            last7Days: {
              Submissions: {
                count: 0
              }
            },
            prev7Days: {},
            last30Days: {},
            prev30Days: {},
            lastYear: {},
            prevYear: {},
            allTime: {},
            draftSubmissions: {},
            liveSubmissions: {},
            updatedAt: new Date('2026-01-01T00:00:00.000Z'),
            earliestDate: new Date('2025-12-01')
          }
        }
        // @ts-expect-error - partial mock of data
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        jest.mocked(getDrilldownMetrics).mockResolvedValueOnce([])

        const options = {
          method: 'get',
          url: '/admin/form-metrics/drilldown/last-7-days/Submissions',
          auth
        }

        const { response, container } = await renderResponse(server, options)

        const $mastheadHeading = container.getByRole('heading', { level: 1 })
        const $links = container.getAllByRole('link')

        expect($mastheadHeading).toHaveTextContent(
          'Defra Form Designer metrics'
        )
        expect($mastheadHeading).toHaveClass('govuk-heading-xl')

        // Check tab headings and active tab
        expect($links[5]).toHaveTextContent('My account')
        expect($links[6]).toHaveTextContent('Manage users')
        expect($links[7]).toHaveTextContent('Admin tools')
        expect($links[8]).toHaveTextContent('Support')
        expect($links[9]).toHaveTextContent('Back to overview metrics')

        expect(response.statusCode).toEqual(StatusCodes.OK)
        expect(response.headers['content-type']).toContain('text/html')
        expect(response.result).toMatchSnapshot()
      })

      test('should filter and redirect with query', async () => {
        const options = {
          method: 'post',
          url: '/admin/form-metrics/form-activity/all',
          auth,
          payload: {
            searchText: 'test search'
          }
        }

        const {
          response: { statusCode, headers }
        } = await renderResponse(server, options)

        expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(headers.location).toBe(
          '/admin/form-metrics/form-activity/all?searchText=test+search&showFilter=Y'
        )
      })

      test('should restore filter on switch of radio options', async () => {
        const options = {
          method: 'post',
          url: '/admin/form-metrics/form-activity/all',
          auth,
          payload: {
            restoreFilter: 'Y'
          }
        }

        yarGetMock = jest.fn().mockReturnValue('?searchText=test2&showFilter=Y')

        const {
          response: { statusCode, headers }
        } = await renderResponse(server, options)

        expect(statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(headers.location).toBe(
          '/admin/form-metrics/form-activity/cy?searchText=test2&showFilter=Y'
        )
      })

      test('should switch from Welsh activity to all forms when restoring filters', async () => {
        yarGetMock = jest.fn().mockReturnValue(undefined)

        const { response } = await renderResponse(server, {
          method: 'post',
          url: '/admin/form-metrics/form-activity/cy',
          auth,
          payload: {
            restoreFilter: 'Y',
            currentTab: 'tab_last30Days'
          }
        })

        expect(yarGetMock).toHaveBeenCalledWith('metrics-filter-all')
        expect(response.statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(response.headers.location).toBe(
          '/admin/form-metrics/form-activity/all#last30Days'
        )
      })

      test('should retain the selected activity type and tab anchor', async () => {
        const { response } = await renderResponse(server, {
          method: 'post',
          url: '/admin/form-metrics/form-activity/all',
          auth,
          payload: {
            activityType: 'cy',
            currentTab: 'tab_last7Days',
            status: ['draft']
          }
        })

        expect(response.statusCode).toBe(StatusCodes.MOVED_TEMPORARILY)
        expect(response.headers.location).toBe(
          '/admin/form-metrics/form-activity/cy#last7Days?status=draft&showFilter=Y'
        )
      })
    })

    describe('regenerate', () => {
      test('should render regenerate form', async () => {
        const options = {
          method: 'get',
          url: '/admin/form-metrics-regenerate',
          auth
        }

        const { response, container } = await renderResponse(server, options)

        const $mastheadHeading = container.getByRole('heading', { level: 1 })

        expect($mastheadHeading).toHaveTextContent(
          'Defra Form Designer metrics'
        )
        expect($mastheadHeading).toHaveClass('govuk-heading-xl')

        const $headings2 = container.getAllByRole('heading', { level: 2 })

        expect($headings2[0]).toHaveTextContent('Regenerating metrics')
        expect($headings2[0]).toHaveClass('govuk-heading-l')

        expect(response.statusCode).toEqual(StatusCodes.OK)
        expect(response.headers['content-type']).toContain('text/html')
        expect(response.result).toMatchSnapshot()
      })

      test('should post and redirect', async () => {
        const options = {
          method: 'post',
          url: '/admin/form-metrics-regenerate',
          auth
        }

        const {
          response: { statusCode, headers }
        } = await renderResponse(server, options)

        expect(statusCode).toBe(StatusCodes.SEE_OTHER)
        expect(headers.location).toBe('/admin/index')
        expect(regenerateMetrics).toHaveBeenCalledWith(auth.credentials.token)
      })
    })

    describe('download', () => {
      test('should download metrics file', async () => {
        const mockMetrics = {
          overview: [
            {
              formStatus: FormStatus.Draft,
              summaryMetrics: { name: 'Form 2', slug: 'form-2' },
              submissionsCount: 2
            }
          ],
          totals: {}
        }
        // @ts-expect-error - partial mock of data
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)
        jest
          .mocked(getMetricsAsExcel)
          .mockReturnValueOnce(Buffer.from('Dummy xlsx content'))

        const options = {
          method: 'get',
          url: '/admin/form-metrics-download',
          auth
        }

        const { response } = await renderResponse(server, options)

        expect(response.statusCode).toEqual(StatusCodes.OK)

        const today = format(new Date(), 'yyyy-MM-dd')

        // Verify headers
        expect(response.headers['content-type']).toBe(
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        expect(response.headers['content-disposition']).toBe(
          `attachment; filename="form-metrics-${today}.xlsx"`
        )
        const content = response.payload
        expect(content).toBe('Dummy xlsx content')
      })

      test('should throw if error during download', async () => {
        const mockMetrics = {
          overview: [
            {
              formStatus: FormStatus.Draft,
              summaryMetrics: { name: 'Form 2', slug: 'form-2' },
              submissionsCount: 2
            }
          ],
          totals: {}
        }
        // @ts-expect-error - partial mock of data
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        jest
          .mocked(publishPlatformMetricsDownloadRequestedEvent)
          .mockImplementationOnce(() => {
            throw new Error('unable to send audit message')
          })

        const options = {
          method: 'get',
          url: '/admin/form-metrics-download',
          auth
        }

        const { response } = await renderResponse(server, options)

        expect(response.statusCode).toEqual(StatusCodes.INTERNAL_SERVER_ERROR)
      })
    })

    describe('public metrics endpoint (for embedding in sharepoint)', () => {
      const mockMetrics = {
        overview: [
          {
            formStatus: FormStatus.Live
          }
        ],
        totals: {
          allTime: {
            Submissions: {
              count: 10
            }
          }
        }
      }

      test('endpoint returns HTML tiles', async () => {
        // @ts-expect-error - partial mock of data
        jest.mocked(getFormMetrics).mockResolvedValueOnce(mockMetrics)

        const options = {
          method: 'get',
          url: '/public/metrics'
        }

        const { response } = await renderResponse(server, options)

        expect(response.statusCode).toBe(StatusCodes.OK)
        expect(response.result).toMatchSnapshot()

        expect(await getCachedMetrics()).toEqual(mockMetrics)
        expect(getFormMetrics).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('buildQueryFromPayload', () => {
    it('should build query string', () => {
      const payload = {
        showFilter: 'N',
        searchText: 'some text',
        status: ['draft', 'live'],
        org: ['Org 1', 'Org 2']
      }
      expect(buildQueryFromPayload(payload)).toBe(
        '?searchText=some+text&showFilter=N&status=draft&status=live&org=Org+1&org=Org+2'
      )
    })

    it('should return empty string when no payload', () => {
      const payload = {}
      expect(buildQueryFromPayload(payload)).toBe('')
    })

    it('should return empty string when action is clear', () => {
      const payload = {
        action: 'clear',
        searchText: 'some text'
      }
      expect(buildQueryFromPayload(payload)).toBe('')
    })
  })
})

/**
 * @import { Server } from '@hapi/hapi'
 * @import { FormOverviewMetric, FormTotalsMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
