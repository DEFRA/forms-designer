import {
  CopyAnswersMetricName,
  CopyFormMetricName,
  CopyPageMetricName,
  FormMetricName,
  FormMetricType,
  FormStatus,
  FunctionalAreaType,
  SigninMetricName
} from '@defra/forms-model'

import { getFormMetrics, getFunctionalAreaMetrics } from '~/src/lib/metrics.js'
import { copyFormConfig } from '~/src/models/admin/metrics-copy-form.js'
import { copyPageConfig } from '~/src/models/admin/metrics-copy-page.js'
import {
  buildMetricsTabs,
  buildMetricsViewModel,
  combineModel,
  createDrilldownHeaderAndRows,
  getPeriodNameFromSlug,
  metricsComponentUsageViewModel,
  metricsCopyActivityViewModel,
  metricsCopyAnswersViewModel,
  metricsDrilldownViewModel,
  metricsFormActivityViewModel,
  metricsSignInViewModel,
  sortMetricRows
} from '~/src/models/admin/metrics.js'

jest.mock('~/src/config.ts')
jest.mock('~/src/lib/metrics.js')

/**
 * @param {string} title
 * @param {string} ariaPeriod
 * @param {string} strapline
 */
function getExpectedTile(title, ariaPeriod, strapline) {
  return {
    ariaLabel: `There has been no change compared to the ${ariaPeriod}`,
    changePercentage: 0,
    changeSymbol: '',
    changeValue: 0,
    count: 0,
    strapline,
    title,
    classes: '',
    invertDirectionColours: false
  }
}

const overviewTooltips = {
  NewFormsCreated: {
    id: 'new-forms-created-tooltip',
    text: 'How many new forms people started in Form Designer.'
  },
  FormsFirstPublished: {
    id: 'forms-first-published-tooltip',
    text: 'How many forms were made available for people to fill in.'
  },
  FormsRePublished: {
    id: 'forms-republished-tooltip',
    text: 'How many existing live forms had changes made, and those changes were subsequently made live.'
  },
  Submissions: {
    id: 'form-submissions-tooltip',
    text: 'How many times someone completed and submitted a form.'
  },
  FormsInDraft: {
    id: 'forms-in-draft-tooltip',
    text: 'How many forms are being worked on and have not been published yet.'
  },
  TimeToPublish: {
    id: 'time-to-publish-tooltip',
    text: 'The average number of days from creating a form to publishing it for the first time.'
  }
}

describe('metrics models', () => {
  describe('metricsCopyAnswersViewModel', () => {
    it('should map overview rows and functional-area totals', () => {
      const metrics = {
        overview: [
          {
            formId: 'form-1',
            summaryMetrics: { name: 'Form 1' },
            submissionsCount: 4
          }
        ],
        totals: /** @type {FunctionalAreaTotalsMetric} */ ({
          updatedAt: new Date('2026-01-15T12:00:00.000Z'),
          earliestDate: new Date('2025-12-01T00:00:00.000Z'),
          last7Days: {
            [CopyAnswersMetricName.CopyAnswersForm]: { count: 2 }
          },
          prev7Days: {},
          last30Days: {},
          prev30Days: {},
          allTime: {},
          prevYear: {}
        })
      }

      // @ts-expect-error - partial mock of data
      const model = metricsCopyAnswersViewModel(metrics)

      expect(model?.formMetricRows).toEqual([
        {
          formName: 'Form 1',
          name: 'Form 1',
          submissions: 4
        }
      ])
      expect(model?.overviewMetrics.last7Days).toMatchObject({
        title: 'Last 7 days',
        tiles: {
          CopyAnswersForm: {
            count: 2,
            drillDown: { enabled: false, url: '' },
            classes: 'govuk-grid-column-one-half'
          }
        }
      })
    })

    it('should sort rows by submissions, highest first, then by form name and status', () => {
      const metrics = {
        overview: [
          {
            formId: 'form-b',
            formStatus: FormStatus.Live,
            summaryMetrics: { name: 'Form B' },
            submissionsCount: 2
          },
          {
            formId: 'form-c',
            formStatus: FormStatus.Live,
            summaryMetrics: { name: 'Form C' },
            submissionsCount: 9
          },
          {
            formId: 'form-a',
            formStatus: FormStatus.Live,
            summaryMetrics: { name: 'Form A', status: FormStatus.Live },
            submissionsCount: 2
          },
          {
            formId: 'form-a',
            formStatus: FormStatus.Draft,
            summaryMetrics: { name: 'Form A', status: FormStatus.Draft },
            submissionsCount: 2
          }
        ],
        totals: /** @type {FunctionalAreaTotalsMetric} */ ({
          updatedAt: new Date('2026-01-15T12:00:00.000Z'),
          earliestDate: new Date('2025-12-01T00:00:00.000Z')
        })
      }

      // @ts-expect-error - partial mock of data
      const model = metricsCopyAnswersViewModel(metrics)

      expect(
        model?.formMetricRows.map((row) => [
          row.formName,
          /** @type {Record<string, unknown>} */ (row).status,
          row.submissions
        ])
      ).toEqual([
        ['Form C', undefined, 9],
        ['Form A', FormStatus.Draft, 2],
        ['Form A', FormStatus.Live, 2],
        ['Form B', undefined, 2]
      ])
      // The overview from the API is left in its original order
      expect(metrics.overview.map((metric) => metric.formId)).toEqual([
        'form-b',
        'form-c',
        'form-a',
        'form-a'
      ])
    })
  })

  describe('metricsSignInViewModel', () => {
    it('should map account recovery tiles for each period', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        earliestDate: new Date('2025-12-01T00:00:00.000Z'),
        last7Days: {
          [SigninMetricName.AccountRecoveryJourney]: { count: 6 },
          [SigninMetricName.AccountRecoveryDetailsNotMatched]: { count: 3 }
        },
        prev7Days: {
          [SigninMetricName.AccountRecoveryJourney]: { count: 3 },
          [SigninMetricName.AccountRecoveryDetailsNotMatched]: { count: 3 }
        },
        last30Days: {
          [SigninMetricName.AccountRecoveryJourney]: { count: 20 },
          [SigninMetricName.AccountRecoveryDetailsNotMatched]: { count: 8 }
        },
        prev30Days: {},
        allTime: {
          [SigninMetricName.AccountRecoveryJourney]: { count: 50 },
          [SigninMetricName.AccountRecoveryDetailsNotMatched]: { count: 12 }
        },
        prevYear: {}
      })

      const model =
        /** @type {NonNullable<ReturnType<typeof metricsSignInViewModel>>} */ (
          metricsSignInViewModel(totals)
        )
      const { last7Days, last30Days, allTime } = model.overviewMetrics

      expect(last7Days.tiles).toMatchObject({
        [SigninMetricName.AccountRecoveryJourney]: {
          title: 'Account recovery journeys',
          count: 6,
          changeValue: 3,
          changePercentage: 100,
          classes: 'govuk-grid-column-one-half',
          tooltip: {
            id: 'account-recovery-journeys-tooltip',
            text: 'Total number of forgotten details journeys (end to end).'
          }
        },
        [SigninMetricName.AccountRecoveryDetailsNotMatched]: {
          title: 'Account details did not match',
          count: 3,
          changeValue: 0,
          classes: 'govuk-grid-column-one-half',
          tooltip: {
            id: 'account-recovery-details-not-matched-tooltip',
            text: 'Total number of instances where the account recovery details did not match.'
          }
        }
      })
      expect(
        last30Days.tiles[SigninMetricName.AccountRecoveryJourney]
      ).toMatchObject({ count: 20 })
      expect(
        last30Days.tiles[SigninMetricName.AccountRecoveryDetailsNotMatched]
      ).toMatchObject({ count: 8 })
      expect(
        allTime.tiles[SigninMetricName.AccountRecoveryJourney]
      ).toMatchObject({ count: 50 })
      expect(
        allTime.tiles[SigninMetricName.AccountRecoveryDetailsNotMatched]
      ).toMatchObject({ count: 12 })
    })

    it('should default account recovery tiles to zero when there are no counts', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        last7Days: {},
        prev7Days: {},
        last30Days: {},
        prev30Days: {},
        allTime: {},
        prevYear: {}
      })

      const model =
        /** @type {NonNullable<ReturnType<typeof metricsSignInViewModel>>} */ (
          metricsSignInViewModel(totals)
        )
      const { tiles } = model.overviewMetrics.last7Days

      expect(tiles[SigninMetricName.AccountRecoveryJourney]).toMatchObject({
        title: 'Account recovery journeys',
        count: 0
      })
      expect(
        tiles[SigninMetricName.AccountRecoveryDetailsNotMatched]
      ).toMatchObject({
        title: 'Account details did not match',
        count: 0
      })
    })
  })

  describe('buildMetricsTabs', () => {
    it('should mark only the selected tab as active', () => {
      expect(buildMetricsTabs('sign-in')).toEqual([
        {
          title: 'Form activity',
          href: '/admin/form-metrics/form-activity/all?restoreFilter=Y'
        },
        {
          title: 'Component usage',
          href: '/admin/form-metrics/component-usage'
        },
        {
          title: 'Sign-in',
          href: '/admin/form-metrics/sign-in',
          active: true
        },
        {
          title: 'Copy answers',
          href: '/admin/form-metrics/copy-answers'
        },
        {
          title: 'Copy page',
          href: '/admin/form-metrics/copy-page'
        },
        {
          title: 'Copy form',
          href: '/admin/form-metrics/copy-form'
        }
      ])
    })

    it('should mark no tab as active if the tab is unknown', () => {
      expect(buildMetricsTabs('unknown').some((item) => 'active' in item)).toBe(
        false
      )
    })
  })

  describe('view models with no metrics', () => {
    const noOverview =
      /** @type {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} */ (
        /** @type {unknown} */ ({ overview: [], totals: {} })
      )

    it('should return undefined for form activity when there are no overview metrics', () => {
      expect(
        metricsFormActivityViewModel(noOverview, {}, 'all')
      ).toBeUndefined()
    })

    it('should return undefined for component usage when there are no overview metrics', () => {
      expect(metricsComponentUsageViewModel(noOverview)).toBeUndefined()
    })

    it('should return undefined for sign-in when there are no totals', () => {
      expect(metricsSignInViewModel(undefined)).toBeUndefined()
    })

    it('should return undefined for copy answers when there are no totals', () => {
      expect(metricsCopyAnswersViewModel({})).toBeUndefined()
    })

    it('should return undefined for copy page when there are no totals', () => {
      expect(metricsCopyActivityViewModel(copyPageConfig, {})).toBeUndefined()
    })

    it('should return undefined for copy form when there are no totals', () => {
      expect(metricsCopyActivityViewModel(copyFormConfig, {})).toBeUndefined()
    })
  })

  describe('metricsCopyActivityViewModel with copy page', () => {
    it('should build tiles and rows for each period from the copy page counts', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ (
        /** @type {unknown} */ ({
          type: FormMetricType.FunctionalAreaTotalsMetric,
          area: FunctionalAreaType.CopyPage,
          earliestDate: new Date('2025-12-01'),
          updatedAt: new Date('2026-01-15T12:00:00.000Z'),
          last7Days: {
            [CopyPageMetricName.CopyPage]: {
              count: 3,
              countsPerForm: { 'form-a': 3 }
            }
          },
          last30Days: {},
          allTime: {
            [CopyPageMetricName.CopyPage]: {
              count: 4,
              countsPerForm: { 'form-a': 3, 'form-b': 1 }
            }
          }
        })
      )
      const overview = /** @type {FormOverviewMetric[]} */ (
        /** @type {unknown} */ ([
          {
            formId: 'form-a',
            summaryMetrics: {
              name: 'Form A',
              slug: 'form-a',
              organisation: 'Org A'
            }
          }
        ])
      )

      const model = metricsCopyActivityViewModel(copyPageConfig, {
        totals,
        overview
      })

      expect(model?.formMetricRows).toEqual({
        last7Days: [
          {
            formId: 'form-a',
            formName: 'Form A',
            slug: 'form-a',
            organisation: 'Org A',
            count: 3
          }
        ],
        last30Days: [],
        allTime: [
          {
            formId: 'form-a',
            formName: 'Form A',
            slug: 'form-a',
            organisation: 'Org A',
            count: 3
          },
          {
            formId: 'form-b',
            formName: 'Form not found',
            slug: 'not-found',
            organisation: 'Unknown',
            count: 1
          }
        ]
      })
      expect(
        model?.overviewMetrics.last7Days.tiles[
          CopyPageMetricName.CopyPageTopForm
        ]
      ).toMatchObject({
        count: 3,
        topForm: { name: 'Form A', organisation: 'Org A' }
      })
      expect(
        model?.overviewMetrics.last30Days.tiles[
          CopyPageMetricName.CopyPageTopForm
        ]
      ).toMatchObject({ count: 0, topForm: undefined })
    })
  })

  describe('metricsCopyActivityViewModel with copy form', () => {
    it('should build tiles and rows for each period from the copy form counts', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ (
        /** @type {unknown} */ ({
          type: FormMetricType.FunctionalAreaTotalsMetric,
          area: FunctionalAreaType.CopyForm,
          earliestDate: new Date('2025-12-01'),
          updatedAt: new Date('2026-01-15T12:00:00.000Z'),
          last7Days: {
            [CopyFormMetricName.CopyForm]: {
              count: 2,
              countsPerForm: { 'form-a': 2 },
              countsPerFormStatus: { 'form-a': { live: 2 } }
            }
          },
          last30Days: {},
          allTime: {
            [CopyFormMetricName.CopyForm]: {
              count: 3,
              countsPerForm: { 'form-a': 2, 'form-b': 1 },
              // form-b was copied before the source status was recorded
              countsPerFormStatus: { 'form-a': { draft: 1, live: 1 } }
            }
          }
        })
      )
      const overview = /** @type {FormOverviewMetric[]} */ (
        /** @type {unknown} */ ([
          {
            formId: 'form-a',
            summaryMetrics: {
              name: 'Form A',
              slug: 'form-a',
              organisation: 'Org A'
            }
          }
        ])
      )

      const model = metricsCopyActivityViewModel(copyFormConfig, {
        totals,
        overview
      })

      expect(model?.formMetricRows).toEqual({
        last7Days: [
          {
            formId: 'form-a',
            formName: 'Form A',
            slug: 'form-a',
            organisation: 'Org A',
            status: 'Live',
            count: 2
          }
        ],
        last30Days: [],
        allTime: [
          {
            formId: 'form-a',
            formName: 'Form A',
            slug: 'form-a',
            organisation: 'Org A',
            status: 'Draft',
            count: 1
          },
          {
            formId: 'form-a',
            formName: 'Form A',
            slug: 'form-a',
            organisation: 'Org A',
            status: 'Live',
            count: 1
          },
          {
            formId: 'form-b',
            formName: 'Form not found',
            slug: 'not-found',
            organisation: 'Unknown',
            status: 'Unknown',
            count: 1
          }
        ]
      })
      expect(
        model?.overviewMetrics.last7Days.tiles[CopyFormMetricName.CopyForm]
      ).toMatchObject({ title: 'Forms copied', count: 2 })
      expect(
        model?.overviewMetrics.last7Days.tiles[
          CopyFormMetricName.CopyFormTopForm
        ]
      ).toMatchObject({
        title: 'Form copied most often',
        count: 2,
        topForm: { name: 'Form A', organisation: 'Org A' }
      })
      expect(
        model?.overviewMetrics.last30Days.tiles[
          CopyFormMetricName.CopyFormTopForm
        ]
      ).toMatchObject({ count: 0, topForm: undefined })
      // Form A's draft and live rows are added up for the top form tile
      expect(
        model?.overviewMetrics.allTime.tiles[CopyFormMetricName.CopyFormTopForm]
      ).toMatchObject({
        count: 2,
        topForm: { name: 'Form A', organisation: 'Org A' }
      })
    })
  })

  describe('getPeriodNameFromSlug', () => {
    it.each([
      ['last-7-days', 'last7Days'],
      ['last-30-days', 'last30Days'],
      ['all-time', 'allTime']
    ])('should map %s to %s', (slug, periodName) => {
      expect(getPeriodNameFromSlug(slug)).toBe(periodName)
    })

    it('should return undefined for an unknown slug', () => {
      expect(getPeriodNameFromSlug('unknown')).toBeUndefined()
    })
  })

  describe('metricsDrilldownViewModel', () => {
    it('should build the drilldown table for the selected period and metric', () => {
      const tileMetrics =
        /** @type {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} */ (
          /** @type {unknown} */ ({
            overview: [
              {
                formId: 'form-id-1',
                formStatus: FormStatus.Live,
                summaryMetrics: {
                  name: 'Form 1',
                  slug: 'form-1',
                  organisation: 'Org 1'
                }
              }
            ],
            totals: {
              updatedAt: new Date('2026-01-15T12:00:00.000Z'),
              earliestDate: new Date('2025-06-01T00:00:00.000Z'),
              last7Days: {},
              prev7Days: {},
              last30Days: {},
              prev30Days: {},
              allTime: {},
              prevYear: {}
            }
          })
        )
      const details = /** @type {FormDrilldownMetric[]} */ (
        /** @type {unknown} */ ([{ formId: 'form-id-1', metricValue: 7 }])
      )

      const model = metricsDrilldownViewModel(
        tileMetrics,
        details,
        'last-30-days',
        FormMetricName.Submissions,
        undefined
      )

      expect(model).toMatchObject({
        metricName: 'submissions',
        periodName: 'Last 30 days',
        fromDate: '16 December 2025',
        toDate: '15 January 2026',
        table: {
          classes: 'moj-scrollable-pane',
          attributes: { 'data-module': 'moj-sortable-table' },
          firstCellIsHeader: true
        }
      })
      expect(model.table.rows).toEqual([
        [
          {
            html: '<a href="/library/form-1" class="govuk-link govuk-link--no-visited-state">Form 1</a>'
          },
          { text: 'Org 1' },
          { attributes: { 'data-sort-value': 7 }, text: '7' }
        ]
      ])
    })
  })

  describe('buildMetricsViewModel', () => {
    const emptyFormMetrics =
      /** @type {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} */ (
        /** @type {unknown} */ ({ overview: [], totals: {} })
      )

    it.each([
      ['component-usage', 'admin/form-metrics-component-usage'],
      ['form-activity', 'admin/form-metrics-form-activity']
    ])(
      'should build the %s view from form metrics',
      async (tab, expectedViewName) => {
        jest.mocked(getFormMetrics).mockResolvedValueOnce(emptyFormMetrics)
        const filter = { searchText: 'abc' }

        const result = await buildMetricsViewModel(tab, filter, 'all')

        expect(getFormMetrics).toHaveBeenCalledWith(filter)
        expect(result).toEqual({
          model: undefined,
          viewName: expectedViewName,
          validTab: true
        })
      }
    )

    it('should build the sign-in view from functional-area metrics', async () => {
      jest
        .mocked(getFunctionalAreaMetrics)
        .mockResolvedValueOnce(
          /** @type {{ totals: FunctionalAreaTotalsMetric }} */ (
            /** @type {unknown} */ ({ totals: undefined })
          )
        )

      const result = await buildMetricsViewModel('sign-in', {}, undefined)

      expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
        FunctionalAreaType.Signin
      )
      expect(result).toEqual({
        model: undefined,
        viewName: 'admin/form-metrics-sign-in',
        validTab: true
      })
    })

    it('should build the copy-page view from functional-area metrics', async () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        last7Days: {},
        prev7Days: {},
        last30Days: {},
        prev30Days: {},
        allTime: {},
        prevYear: {}
      })
      jest
        .mocked(getFunctionalAreaMetrics)
        .mockResolvedValueOnce({ totals, overview: [] })

      const result = await buildMetricsViewModel('copy-page', {}, undefined)

      expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
        FunctionalAreaType.CopyPage
      )
      expect(result.viewName).toBe('admin/form-metrics-copy-activity')
      expect(result.validTab).toBe(true)
      expect(result.model).toMatchObject({
        overviewMetrics: { last7Days: { title: 'Last 7 days' } },
        formMetricRows: { last7Days: [], last30Days: [], allTime: [] },
        copyActivity: copyPageConfig
      })
    })

    it('should build the copy-form view from functional-area metrics', async () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        last7Days: {},
        prev7Days: {},
        last30Days: {},
        prev30Days: {},
        allTime: {},
        prevYear: {}
      })
      jest
        .mocked(getFunctionalAreaMetrics)
        .mockResolvedValueOnce({ totals, overview: [] })

      const result = await buildMetricsViewModel('copy-form', {}, undefined)

      expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
        FunctionalAreaType.CopyForm
      )
      expect(result.viewName).toBe('admin/form-metrics-copy-activity')
      expect(result.validTab).toBe(true)
      expect(result.model).toMatchObject({
        overviewMetrics: { last7Days: { title: 'Last 7 days' } },
        formMetricRows: { last7Days: [], last30Days: [], allTime: [] },
        copyActivity: copyFormConfig
      })
    })

    it('should flag an unknown tab as invalid', async () => {
      const result = await buildMetricsViewModel('unknown', {}, undefined)

      expect(result).toEqual({
        validTab: false,
        viewName: 'admin/form-metrics-missing'
      })
      expect(getFormMetrics).not.toHaveBeenCalled()
      expect(getFunctionalAreaMetrics).not.toHaveBeenCalled()
    })

    it('should build the copy-answers view from functional-area metrics', async () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        updatedAt: new Date('2026-01-15T12:00:00.000Z'),
        last7Days: {},
        prev7Days: {},
        last30Days: {},
        prev30Days: {},
        allTime: {},
        prevYear: {}
      })
      jest.mocked(getFunctionalAreaMetrics).mockResolvedValueOnce({ totals })

      const result = await buildMetricsViewModel('copy-answers', {}, undefined)

      expect(getFunctionalAreaMetrics).toHaveBeenCalledWith(
        FunctionalAreaType.CopyAnswers
      )
      expect(result.viewName).toBe('admin/form-metrics-copy-answers')
      expect(result.model).toMatchObject({
        overviewMetrics: {
          last7Days: { title: 'Last 7 days' }
        },
        formMetricRows: []
      })
    })
  })

  describe('metricsFormActivityViewModel', () => {
    it('should populate form activity model', () => {
      const mockMetrics = {
        overview: [
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-2',
            formStatus: FormStatus.Draft,
            summaryMetrics: {
              name: 'form2'
            },
            featureMetrics: {},
            submissionsCount: 2,
            updatedAt: new Date()
          },
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-1',
            formStatus: FormStatus.Draft,
            summaryMetrics: {
              name: 'form1'
            },
            featureMetrics: {},
            submissionsCount: 5,
            updatedAt: new Date()
          }
        ],
        totals: {
          last7Days: {
            [FormMetricName.Submissions]: 10
          },
          prev7Days: {
            [FormMetricName.Submissions]: 5
          },
          last30Days: {},
          prev30Days: {},
          lastYear: {},
          prevYear: {},
          allTime: {},
          draftSubmissions: {
            'form-id-1': 5,
            'form-id-2': 2
          },
          liveSubmissions: {
            'form-id-1': 3
          },
          updatedAt: new Date('2026-01-01T00:00:00.000Z')
        }
      }

      // @ts-expect-error - partial data mocked
      const model = metricsFormActivityViewModel(mockMetrics, {})

      expect(model?.formMetricRows).toEqual([
        {
          daysToPublish: '-',
          features: '',
          formName: 'form2',
          name: 'form2',
          submissions: 2,
          republished: '-'
        },
        {
          daysToPublish: '-',
          features: '',
          formName: 'form1',
          name: 'form1',
          submissions: 5,
          republished: '-'
        }
      ])
      expect(model?.overviewMetrics.last7Days).toEqual({
        fromDate: '25 December 2025',
        toDate: '1 January 2026',
        title: 'Last 7 days',
        tiles: {
          NewFormsCreated: {
            ...getExpectedTile(
              'New forms created',
              'previous 7 days',
              'No difference in forms created than last week'
            ),
            tooltip: overviewTooltips.NewFormsCreated,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-7-days/NewFormsCreated'
            }
          },
          FormsFirstPublished: {
            ...getExpectedTile(
              'Forms first published',
              'previous 7 days',
              'No difference in forms first published than last week'
            ),
            tooltip: overviewTooltips.FormsFirstPublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-7-days/FormsFirstPublished'
            }
          },
          FormsRePublished: {
            ...getExpectedTile(
              'Form re-published',
              'previous 7 days',
              'No difference in  re-published than last week'
            ),
            tooltip: overviewTooltips.FormsRePublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-7-days/FormsRePublished'
            }
          },
          Submissions: {
            ...getExpectedTile(
              'Form submissions',
              'previous 7 days',
              'No difference in submissions  than last week'
            ),
            tooltip: overviewTooltips.Submissions,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-7-days/Submissions'
            }
          },
          FormsInDraft: {
            ...getExpectedTile(
              'Forms in draft',
              'previous 7 days',
              'No difference in forms  than last week'
            ),
            tooltip: overviewTooltips.FormsInDraft,
            drillDown: {
              enabled: false,
              url: ''
            }
          },
          TimeToPublish: {
            ...getExpectedTile(
              'Average time to publish',
              'previous 7 days',
              'No difference in days  than last week'
            ),
            units: 'days',
            tooltip: overviewTooltips.TimeToPublish,
            drillDown: {
              enabled: false,
              url: ''
            }
          }
        }
      })
      expect(model?.overviewMetrics.last30Days).toEqual({
        fromDate: '2 December 2025',
        toDate: '1 January 2026',
        title: 'Last 30 days',
        tiles: {
          NewFormsCreated: {
            ...getExpectedTile(
              'New forms created',
              'previous 30 days',
              'No difference in forms created than last month'
            ),
            tooltip: overviewTooltips.NewFormsCreated,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-30-days/NewFormsCreated'
            }
          },
          FormsFirstPublished: {
            ...getExpectedTile(
              'Forms first published',
              'previous 30 days',
              'No difference in forms first published than last month'
            ),
            tooltip: overviewTooltips.FormsFirstPublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-30-days/FormsFirstPublished'
            }
          },
          FormsRePublished: {
            ...getExpectedTile(
              'Form re-published',
              'previous 30 days',
              'No difference in  re-published than last month'
            ),
            tooltip: overviewTooltips.FormsRePublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-30-days/FormsRePublished'
            }
          },
          Submissions: {
            ...getExpectedTile(
              'Form submissions',
              'previous 30 days',
              'No difference in submissions  than last month'
            ),
            tooltip: overviewTooltips.Submissions,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-30-days/Submissions'
            }
          },
          FormsInDraft: {
            ...getExpectedTile(
              'Forms in draft',
              'previous 30 days',
              'No difference in forms  than last month'
            ),
            tooltip: overviewTooltips.FormsInDraft,
            drillDown: {
              enabled: false,
              url: ''
            }
          },
          TimeToPublish: {
            ...getExpectedTile(
              'Average time to publish',
              'previous 30 days',
              'No difference in days  than last month'
            ),
            units: 'days',
            tooltip: overviewTooltips.TimeToPublish,
            drillDown: {
              enabled: false,
              url: ''
            }
          }
        }
      })
      expect(model?.overviewMetrics.allTime).toEqual({
        fromDate: undefined,
        toDate: '1 January 2026',
        title: 'All time',
        tiles: {
          NewFormsCreated: {
            ...getExpectedTile(
              'New forms created',
              'previous year',
              'No difference in forms created than last year'
            ),
            tooltip: overviewTooltips.NewFormsCreated,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/all-time/NewFormsCreated'
            }
          },
          FormsFirstPublished: {
            ...getExpectedTile(
              'Forms first published',
              'previous year',
              'No difference in forms first published than last year'
            ),
            tooltip: overviewTooltips.FormsFirstPublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/all-time/FormsFirstPublished'
            }
          },
          FormsRePublished: {
            ...getExpectedTile(
              'Form re-published',
              'previous year',
              'No difference in  re-published than last year'
            ),
            tooltip: overviewTooltips.FormsRePublished,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/all-time/FormsRePublished'
            }
          },
          Submissions: {
            ...getExpectedTile(
              'Form submissions',
              'previous year',
              'No difference in submissions  than last year'
            ),
            tooltip: overviewTooltips.Submissions,
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/all-time/Submissions'
            }
          },
          FormsInDraft: {
            ...getExpectedTile(
              'Forms in draft',
              'previous year',
              'No difference in forms  than last year'
            ),
            tooltip: overviewTooltips.FormsInDraft,
            drillDown: {
              enabled: false,
              url: ''
            }
          },
          TimeToPublish: {
            ...getExpectedTile(
              'Average time to publish',
              'previous year',
              'No difference in days  than last year'
            ),
            units: 'days',
            tooltip: overviewTooltips.TimeToPublish,
            drillDown: {
              enabled: false,
              url: ''
            }
          }
        }
      })
    })
  })

  describe('metricsComponentUsageViewModel', () => {
    it('should populate component usage model', () => {
      const mockMetrics = {
        overview: [
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-1',
            formStatus: FormStatus.Draft,
            summaryMetrics: {
              name: 'form1'
            },
            featureMetrics: {
              features: {
                'File upload': 1,
                'Email confirmation': 1,
                'GOV.UK Pay': 1,
                Declarations: 1,
                Sections: 1
              },
              formStructure: {
                conditions: 0,
                pages: 4,
                questionTypes: 6,
                questions: 9,
                sections: 1
              },
              questionTypes: {
                CheckboxesField: 2,
                DeclarationField: 1,
                FileUploadField: 1,
                PaymentField: 1,
                RadiosField: 1,
                TextField: 3
              }
            },
            updatedAt: new Date()
          },
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-2',
            formStatus: FormStatus.Draft,
            summaryMetrics: {
              name: 'form2'
            },
            featureMetrics: {
              features: {
                'File upload': 1,
                'Email confirmation': 1,
                Declarations: 1,
                Sections: 1
              },
              formStructure: {
                conditions: 1,
                pages: 7,
                questionTypes: 8,
                questions: 11,
                sections: 2
              },
              questionTypes: {
                CheckboxesField: 3,
                DeclarationField: 1,
                FileUploadField: 1,
                RadiosField: 2,
                TextField: 7
              }
            },
            updatedAt: new Date()
          }
        ]
      }

      // @ts-expect-error - partial data mocked
      const model = metricsComponentUsageViewModel(mockMetrics)

      expect(model).toEqual({
        formUsageQuestionTypes: [
          {
            questionTypeName: 'TextField',
            draft: {
              questionTypeName: 'TextField',
              totalUsage: 10,
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            questionTypeName: 'CheckboxesField',
            draft: {
              questionTypeName: 'CheckboxesField',
              totalUsage: 5,
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            questionTypeName: 'RadiosField',
            draft: {
              questionTypeName: 'RadiosField',
              totalUsage: 3,
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            questionTypeName: 'DeclarationField',
            draft: {
              questionTypeName: 'DeclarationField',
              totalUsage: 2,
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            questionTypeName: 'FileUploadField',
            draft: {
              questionTypeName: 'FileUploadField',
              totalUsage: 2,
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            questionTypeName: 'PaymentField',
            draft: {
              questionTypeName: 'PaymentField',
              totalUsage: 1,
              formsUsing: 1,
              percentage: '50.0%'
            },
            live: {}
          }
        ],
        formUsageFeatures: [
          {
            featureName: 'File upload',
            draft: {
              featureName: 'File upload',
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            featureName: 'Email confirmation',
            draft: {
              featureName: 'Email confirmation',
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            featureName: 'Declarations',
            draft: {
              featureName: 'Declarations',
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            featureName: 'Sections',
            draft: {
              featureName: 'Sections',
              formsUsing: 2,
              percentage: '100.0%'
            },
            live: {}
          },
          {
            featureName: 'GOV.UK Pay',
            draft: {
              featureName: 'GOV.UK Pay',
              formsUsing: 1,
              percentage: '50.0%'
            },
            live: {}
          }
        ],
        formUsageFormStructures: [
          {
            metricName: 'Conditions per form',
            draft: {
              metricName: 'Conditions per form',
              average: '0.5',
              minimum: 0,
              maximum: 1
            },
            live: {}
          },
          {
            metricName: 'Pages per form',
            draft: {
              metricName: 'Pages per form',
              average: '5.5',
              minimum: 4,
              maximum: 7
            },
            live: {}
          },
          {
            metricName: 'Question types per form',
            draft: {
              metricName: 'Question types per form',
              average: '7.0',
              minimum: 6,
              maximum: 8
            },
            live: {}
          },
          {
            metricName: 'Questions per form',
            draft: {
              metricName: 'Questions per form',
              average: '10.0',
              minimum: 9,
              maximum: 11
            },
            live: {}
          },
          {
            metricName: 'Sections per form',
            draft: {
              metricName: 'Sections per form',
              average: '1.5',
              minimum: 1,
              maximum: 2
            },
            live: {}
          }
        ]
      })
    })
  })

  describe('combineModel', () => {
    it('should add live metrics alongside existing draft ones', () => {
      const combinedElement = [
        {
          questionTypeName: 'TextField',
          draft: {
            questionTypeName: 'TextField',
            totalUsage: 10,
            formsUsing: 2,
            percentage: '100.0%'
          },
          live: {}
        }
      ]
      const liveElement = [
        {
          questionTypeName: 'TextField',
          totalUsage: 6,
          formsUsing: 1,
          percentage: '30.0%'
        }
      ]
      combineModel(combinedElement, liveElement, 'questionTypeName')

      expect(combinedElement).toEqual([
        {
          questionTypeName: 'TextField',
          draft: {
            questionTypeName: 'TextField',
            totalUsage: 10,
            formsUsing: 2,
            percentage: '100.0%'
          },
          live: {
            questionTypeName: 'TextField',
            totalUsage: 6,
            formsUsing: 1,
            percentage: '30.0%'
          }
        }
      ])
    })

    it('should add live metrics alongside missing draft ones', () => {
      /** @type {FormTimelineMetric[]} */
      const combinedElement = []
      const liveElement = [
        {
          questionTypeName: 'TextField',
          totalUsage: 6,
          formsUsing: 1,
          percentage: '30.0%'
        }
      ]
      combineModel(combinedElement, liveElement, 'questionTypeName')

      expect(combinedElement).toEqual([
        {
          questionTypeName: 'TextField',
          draft: {},
          live: {
            questionTypeName: 'TextField',
            totalUsage: 6,
            formsUsing: 1,
            percentage: '30.0%'
          }
        }
      ])
    })

    describe('createDrilldownHeaderAndRows', () => {
      const drilldownMetrics = {
        totals: {},
        overview: [
          {
            formId: 'form-id-1',
            formStatus: FormStatus.Live,
            summaryMetrics: {
              name: 'Form 1',
              slug: 'form-1',
              organisation: 'Org 1'
            }
          },
          {
            formId: 'form-id-2',
            formStatus: FormStatus.Live,
            summaryMetrics: {
              name: 'Form 2',
              slug: 'form-2',
              organisation: 'Org 2'
            }
          },
          {
            formId: 'form-id-3',
            formStatus: FormStatus.Draft,
            summaryMetrics: {
              name: 'Form 3',
              slug: 'form-3',
              organisation: 'Org 2'
            }
          },
          {
            formId: 'form-id-1',
            formStatus: FormStatus.Live,
            summaryMetrics: {}
          }
        ]
      }
      it('should create headers and rows for grouped metrics', () => {
        const details = [
          {
            formId: 'form-id-1',
            metricValue: 55
          },
          {
            formId: 'form-id-3',
            metricValue: 2
          },
          {
            formId: 'form-id-1',
            metricValue: 990
          },
          {
            formId: 'form-id-unknown',
            metricValue: 4
          }
        ]
        const res = createDrilldownHeaderAndRows(
          // @ts-expect-error - partial mock of data
          drilldownMetrics,
          'Submissions',
          details
        )
        expect(res).toEqual({
          head: [
            {
              attributes: { 'aria-sort': 'ascending' },
              classes: 'govuk-!-width-one-half',
              text: 'Form name'
            },
            { attributes: { 'aria-sort': 'none' }, text: 'Organisation' },
            { attributes: { 'aria-sort': 'none' }, text: 'Submissions' }
          ],
          rows: [
            [
              {
                html: '<a href="/library/form-1" class="govuk-link govuk-link--no-visited-state">Form 1</a>'
              },
              {
                text: 'Org 1'
              },
              {
                attributes: {
                  'data-sort-value': 1045
                },
                text: '1,045'
              }
            ],
            [
              {
                html: '<a href="/library/form-3" class="govuk-link govuk-link--no-visited-state">Form 3</a>'
              },
              {
                text: 'Org 2'
              },
              {
                attributes: {
                  'data-sort-value': 2
                },
                text: '2'
              }
            ],
            [
              {
                html: '<a href="/library/not-found" class="govuk-link govuk-link--no-visited-state">Form not found</a>'
              },
              {
                text: 'Unknown'
              },
              {
                attributes: {
                  'data-sort-value': 4
                },
                text: '4'
              }
            ]
          ]
        })
      })

      it('should create headers and rows for non-grouped metrics', () => {
        const details = [
          {
            formId: 'form-id-1',
            createdAt: new Date('2026-02-01T14:00:00.000Z')
          },
          {
            formId: 'form-id-3',
            createdAt: new Date('2026-03-02T08:00:00.000Z')
          },
          {
            formId: 'form-id-unknown',
            createdAt: new Date('2026-03-02T08:00:00.000Z')
          }
        ]
        const res = createDrilldownHeaderAndRows(
          // @ts-expect-error - partial mock of data
          drilldownMetrics,
          'FormsFirstPublished',
          details
        )
        expect(res).toEqual({
          head: [
            {
              attributes: { 'aria-sort': 'ascending' },
              classes: 'govuk-!-width-one-half',
              text: 'Form name'
            },
            { attributes: { 'aria-sort': 'none' }, text: 'Organisation' },
            {
              attributes: { 'aria-sort': 'none' },
              text: 'First published date'
            }
          ],
          rows: [
            [
              {
                html: '<a href="/library/form-1" class="govuk-link govuk-link--no-visited-state">Form 1</a>'
              },
              {
                text: 'Org 1'
              },
              {
                attributes: {
                  'data-sort-value': '2026-02-01 14:00:00'
                },
                text: '01 Feb 2026 2:00 pm'
              }
            ],
            [
              {
                html: '<a href="/library/form-3" class="govuk-link govuk-link--no-visited-state">Form 3</a>'
              },
              {
                text: 'Org 2'
              },
              {
                attributes: {
                  'data-sort-value': '2026-03-02 08:00:00'
                },
                text: '02 Mar 2026 8:00 am'
              }
            ],
            [
              {
                html: '<a href="/library/not-found" class="govuk-link govuk-link--no-visited-state">Form not found</a>'
              },
              {
                text: 'Unknown'
              },
              {
                attributes: {
                  'data-sort-value': '2026-03-02 08:00:00'
                },
                text: '02 Mar 2026 8:00 am'
              }
            ]
          ]
        })
      })

      it('should omit optional drilldown headers and values for disabled metrics', () => {
        const result = createDrilldownHeaderAndRows(
          // @ts-expect-error - no form details are needed for a disabled metric
          { overview: [] },
          FormMetricName.FormsInDraft,
          [{ formId: 'form-id-unknown', metricValue: 1 }]
        )

        expect(result).toEqual({
          head: [
            {
              text: 'Form name',
              attributes: { 'aria-sort': 'ascending' },
              classes: 'govuk-!-width-one-half'
            },
            { text: 'Organisation', attributes: { 'aria-sort': 'none' } }
          ],
          rows: []
        })
      })
    })
  })

  describe('sortMetricsRows', () => {
    const rows = [
      { name: 'Smith', value: 'Smith value' },
      { name: 'Abingdon', value: 'Abingdon value' },
      { name: 'Carter', value: 'Carter value' }
    ]

    it('should ignore sort if no criteria passed', () => {
      const rowsCopy = JSON.parse(JSON.stringify(rows))
      const res = sortMetricRows(rowsCopy, {})
      expect(res).toEqual(rows)
    })

    it('should ignore sort if no match of column name', () => {
      const rowsCopy = JSON.parse(JSON.stringify(rows))
      const res = sortMetricRows(rowsCopy, {
        sortCol: 'badname',
        sortDir: 'ascending'
      })
      expect(res).toEqual(rows)
    })

    it('should ignore sort ascending', () => {
      const rowsCopy = JSON.parse(JSON.stringify(rows))
      const res = sortMetricRows(rowsCopy, {
        sortCol: 'name',
        sortDir: 'ascending'
      })
      expect(res).toEqual([
        { name: 'Abingdon', value: 'Abingdon value' },
        { name: 'Carter', value: 'Carter value' },
        { name: 'Smith', value: 'Smith value' }
      ])
    })

    it('should ignore sort descending', () => {
      const rowsCopy = JSON.parse(JSON.stringify(rows))
      const res = sortMetricRows(rowsCopy, {
        sortCol: 'name',
        sortDir: 'descending'
      })
      expect(res).toEqual([
        { name: 'Smith', value: 'Smith value' },
        { name: 'Carter', value: 'Carter value' },
        { name: 'Abingdon', value: 'Abingdon value' }
      ])
    })
  })
})

/**
 * @import { FormTimelineMetric } from '@defra/forms-model'
 * @import { FormDrilldownMetric, FormOverviewMetric, FormTotalsMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
