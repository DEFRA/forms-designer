import {
  CopyFormMetricName,
  FormMetricName,
  FormMetricType,
  FormStatus,
  SigninMetricName
} from '@defra/forms-model'

import {
  HALF_WIDTH_TILE_CLASSES,
  buildAriaLabel,
  buildChangePhrase,
  calcChangePercentage,
  collateSpecificTileCounts,
  componentUsageFeatures,
  componentUsageFormStructures,
  componentUsageQuestionTypes,
  createTiles,
  mapFunctionalAreaMetrics,
  mapOverviewMetrics,
  mapOverviewTiles,
  mapQuestionTypes,
  mapReportPeriods,
  mapTotalMetrics,
  oneDecimalPlace,
  pluraliseNoun
} from '~/src/models/admin/metrics-helper.js'
import { MetricsTileConfig } from '~/src/models/admin/metrics-tile-config.js'
import { tilePeriodNames } from '~/src/models/admin/metrics.js'

describe('metrics model', () => {
  describe('buildAriaLabel', () => {
    it('should build label when no change from previous period', () => {
      const label = buildAriaLabel('', 0, 0, 'last 7 days')
      expect(label).toBe('There has been no change compared to the last 7 days')
    })

    it('should build label when positive change from previous period', () => {
      const label = buildAriaLabel('+', 10, 5.1, 'last 7 days')
      expect(label).toBe(
        'There has been an increase of 10 (+5.1%) compared to the last 7 days'
      )
    })

    it('should build label when negative change from previous period', () => {
      const label = buildAriaLabel('-', 7, -3.1, 'last 7 days')
      expect(label).toBe(
        'There has been a decrease of 7 (-3.1%) compared to the last 7 days'
      )
    })
  })

  describe('buildChangePhrase', () => {
    it('should build label when no change from previous period', () => {
      const phrase = buildChangePhrase({ changeSymbol: '', changeValue: 0 })
      expect(phrase).toBe('No difference in')
    })

    it('should build label when positive change from previous period', () => {
      const phrase = buildChangePhrase({ changeSymbol: '+', changeValue: 12 })
      expect(phrase).toBe('12 more')
    })

    it('should build label when negative change from previous period', () => {
      const phrase = buildChangePhrase({ changeSymbol: '-', changeValue: 3 })
      expect(phrase).toBe('3 fewer')
    })
  })

  describe('calcChangePercentage', () => {
    it('should handle zero for current and previous', () => {
      expect(calcChangePercentage(0, 0)).toBe(0)
    })
    it('should handle zero for previous', () => {
      expect(calcChangePercentage(1, 0)).toBe(100)
    })
    it('should handle normal percentage', () => {
      expect(calcChangePercentage(1, 2)).toBe(-50)
    })
    it('should truncate to one decimal place', () => {
      expect(calcChangePercentage(1, 3)).toBe(-66.7)
    })
  })

  describe('mapOverviewMetrics', () => {
    it('should map all metric types when maps empty and draft', () => {
      const metrics = /** @type {FormOverviewMetric[]} */ ([
        {
          type: FormMetricType.OverviewMetric,
          formStatus: FormStatus.Draft,
          formId: 'form-id',
          summaryMetrics: {
            name: 'form-name',
            features: []
          },
          featureMetrics: {},
          submissionsCount: 0,
          updatedAt: new Date('2026-01-01')
        }
      ])
      expect(mapOverviewMetrics(metrics)).toEqual([
        {
          daysToPublish: '-',
          features: '',
          name: 'form-name',
          formName: 'form-name',
          republished: '-',
          submissions: 0
        }
      ])
    })

    it('should map all metric types when live', () => {
      const metrics = /** @type {FormOverviewMetric[]} */ ([
        {
          type: FormMetricType.OverviewMetric,
          formStatus: FormStatus.Live,
          formId: 'form-id',
          summaryMetrics: {
            name: 'form-name',
            features: ['Email', 'File upload'],
            republished: 2,
            daysToPublish: 17
          },
          featureMetrics: {},
          submissionsCount: 4,

          updatedAt: new Date('2026-01-01')
        }
      ])
      expect(mapOverviewMetrics(metrics)).toEqual([
        {
          features: 'Email, File upload',
          name: 'form-name',
          formName: 'form-name',
          submissions: 4,
          daysToPublish: 17,
          republished: 2
        }
      ])
    })
  })

  describe('oneDecimalPlace', () => {
    it('should handle zero', () => {
      expect(oneDecimalPlace(0)).toBe(0)
    })
    it('should handle 1 decimal place', () => {
      expect(oneDecimalPlace(5.2)).toBe(5.2)
    })
    it('should handle 2 decimal places', () => {
      expect(oneDecimalPlace(5.26)).toBe(5.3)
    })
    it('should handle many decimal places', () => {
      expect(oneDecimalPlace(5.2169034)).toBe(5.2)
    })
    it('should handle Infinity', () => {
      expect(oneDecimalPlace(10 / 0)).toBe(Infinity)
    })
  })

  describe('componentUsageFormStructures', () => {
    it('should handle no metrics', () => {
      const metrics =
        /** @type {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} */ ({
          overview: [],
          totals: {
            type: FormMetricType.TotalsMetric,
            updatedAt: new Date(),
            earliestDate: new Date('2025-03-01')
          }
        })
      expect(componentUsageFormStructures(metrics, FormStatus.Draft)).toEqual(
        []
      )
    })

    it('should calculate min/max/avg', () => {
      const metrics = {
        overview: [
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-1',
            formStatus: FormStatus.Draft,
            summaryMetrics: {},
            featureMetrics: {
              formStructure: /** @type {Record<string, number>} */ ({
                pages: 5,
                sections: 3,
                conditions: 2,
                questionTypes: 10
              })
            },
            submissionsCount: 0,
            updatedAt: new Date()
          },
          {
            type: FormMetricType.OverviewMetric,
            formId: 'form-id-2',
            formStatus: FormStatus.Draft,
            summaryMetrics: {},
            featureMetrics: {
              formStructure: /** @type {Record<string, number>} */ ({
                pages: 17,
                sections: 7,
                conditions: 4,
                questionTypes: 11
              })
            },
            submissionsCount: 0,
            updatedAt: new Date()
          }
        ],
        totals: {
          type: FormMetricType.TotalsMetric,
          updatedAt: new Date()
        }
      }
      // @ts-expect-error - partial mock of data
      expect(componentUsageFormStructures(metrics, FormStatus.Draft)).toEqual([
        {
          metricName: 'Pages per form',
          minimum: 5,
          maximum: 17,
          average: '11.0'
        },
        {
          metricName: 'Sections per form',
          minimum: 3,
          maximum: 7,
          average: '5.0'
        },
        {
          metricName: 'Conditions per form',
          minimum: 2,
          maximum: 4,
          average: '3.0'
        },
        {
          metricName: 'Question types per form',
          minimum: 10,
          maximum: 11,
          average: '10.5'
        }
      ])
    })
  })

  describe('componentUsageQuestionTypes', () => {
    it('should aggregate question usage for the requested form status', () => {
      const metrics = {
        overview: [
          {
            formStatus: FormStatus.Draft,
            featureMetrics: {
              questionTypes: { TextField: 2, DateField: 1 }
            }
          },
          {
            formStatus: FormStatus.Draft,
            featureMetrics: {
              questionTypes: { TextField: 3 }
            }
          },
          {
            formStatus: FormStatus.Live,
            featureMetrics: {
              questionTypes: { DateField: 4 }
            }
          }
        ],
        totals: {}
      }

      // @ts-expect-error - partial mock of data
      expect(componentUsageQuestionTypes(metrics, FormStatus.Draft)).toEqual([
        {
          questionTypeName: 'TextField',
          totalUsage: 5,
          formsUsing: 2,
          percentage: '100.0%'
        },
        {
          questionTypeName: 'DateField',
          totalUsage: 1,
          formsUsing: 1,
          percentage: '50.0%'
        }
      ])
    })
  })

  describe('mapQuestionTypes', () => {
    it('should report zero forms when no usage count is provided', () => {
      expect(mapQuestionTypes([['TextField', 2]], new Map(), 4)).toEqual([
        {
          questionTypeName: 'TextField',
          totalUsage: 2,
          formsUsing: 0,
          percentage: '0.0%'
        }
      ])
    })
  })

  describe('componentUsageFeatures', () => {
    it('should count each feature once per matching form', () => {
      const metrics = {
        overview: [
          {
            formStatus: FormStatus.Draft,
            featureMetrics: { features: { Conditions: 3, Repeaters: 1 } }
          },
          {
            formStatus: FormStatus.Draft,
            featureMetrics: { features: { Conditions: 1 } }
          },
          {
            formStatus: FormStatus.Live,
            featureMetrics: { features: { Repeaters: 1 } }
          }
        ],
        totals: {}
      }

      // @ts-expect-error - partial mock of data
      expect(componentUsageFeatures(metrics, FormStatus.Draft)).toEqual([
        {
          featureName: 'Conditions',
          formsUsing: 2,
          percentage: '100.0%'
        },
        {
          featureName: 'Repeaters',
          formsUsing: 1,
          percentage: '50.0%'
        }
      ])
    })
  })

  describe('componentUsageFormStructures unknown metrics', () => {
    it('should label unknown form structure metrics', () => {
      const metrics = {
        overview: [
          {
            formStatus: FormStatus.Draft,
            featureMetrics: {
              formStructure: { customMetric: 2 }
            }
          }
        ],
        totals: {}
      }

      // @ts-expect-error - partial mock of data
      expect(componentUsageFormStructures(metrics, FormStatus.Draft)).toEqual([
        {
          metricName: 'Unknown',
          average: '2.0',
          minimum: 2,
          maximum: 2
        }
      ])
    })
  })

  describe('mapOverviewTiles', () => {
    it('should leave missing date range values undefined', () => {
      const periodNames = {
        ariaPeriodName: 'previous 7 days',
        straplinePeriodName: 'last week',
        slug: 'last-7-days'
      }

      const result = mapOverviewTiles(
        {
          key: 'allTime',
          title: 'Custom period',
          dateRange: { fromDate: undefined, toDate: undefined },
          currPeriod: undefined,
          prevPeriod: undefined,
          periodNames
        },
        undefined
      )

      expect(result).toMatchObject({
        fromDate: undefined,
        toDate: undefined,
        title: 'Custom period'
      })
    })
  })

  describe('mapTotalMetrics', () => {
    it('should map date ranges, count changes, and drilldown links', () => {
      const totals = {
        updatedAt: new Date('2026-01-15T12:30:00.000Z'),
        earliestDate: new Date('2025-12-01T12:30:00.000Z'),
        last7Days: { [FormMetricName.NewFormsCreated]: { count: 3 } },
        prev7Days: { [FormMetricName.NewFormsCreated]: { count: 2 } },
        last30Days: {},
        prev30Days: {},
        allTime: {},
        prevYear: {}
      }
      const periods = {
        last7Days: {
          ariaPeriodName: 'previous 7 days',
          straplinePeriodName: 'last week',
          slug: 'last-7-days'
        },
        last30Days: {
          ariaPeriodName: 'previous 30 days',
          straplinePeriodName: 'last month',
          slug: 'last-30-days'
        },
        allTime: {
          ariaPeriodName: 'previous year',
          straplinePeriodName: 'last year',
          slug: 'all-time'
        }
      }

      // @ts-expect-error - partial mock of data
      const result = mapTotalMetrics(totals, periods, 'cy')

      expect(result.last7Days).toMatchObject({
        fromDate: '8 January 2026',
        toDate: '15 January 2026',
        title: 'Last 7 days',
        tiles: {
          [FormMetricName.NewFormsCreated]: {
            count: 3,
            changeSymbol: '+',
            changeValue: 1,
            changePercentage: 50,
            strapline: '1 more form created than last week',
            drillDown: {
              enabled: true,
              url: '/admin/form-metrics/drilldown/last-7-days/NewFormsCreated/cy'
            }
          },
          [FormMetricName.FormsInDraft]: {
            drillDown: { enabled: false, url: '' }
          },
          [FormMetricName.TimeToPublish]: {
            units: 'days'
          }
        }
      })
      expect(result.allTime.fromDate).toBe('1 December 2025')
    })
  })

  describe('MetricsTileConfig formatting functions', () => {
    it('should format date for NewFormsCreated', () => {
      const config = MetricsTileConfig[FormMetricName.NewFormsCreated]
      const res = config.drillDown.valueFunc
        ? config.drillDown.valueFunc(
            // @ts-expect-error - partial mock of data
            {
              createdAt: new Date('2026-02-03T13:25:00.000Z')
            }
          )
        : undefined
      expect(res).toEqual({
        attributes: {
          'data-sort-value': '2026-02-03 13:25:00'
        },
        text: '03 Feb 2026 1:25 pm'
      })
    })

    it('should format date for FormsFirstPublished', () => {
      const config = MetricsTileConfig[FormMetricName.FormsFirstPublished]
      const res = config.drillDown.valueFunc
        ? config.drillDown.valueFunc(
            // @ts-expect-error - partial mock of data
            {
              createdAt: new Date('2026-02-03T13:25:00.000Z')
            }
          )
        : undefined
      expect(res).toEqual({
        attributes: {
          'data-sort-value': '2026-02-03 13:25:00'
        },
        text: '03 Feb 2026 1:25 pm'
      })
    })

    it('should format date for FormsRePublished', () => {
      const config = MetricsTileConfig[FormMetricName.FormsRePublished]
      const res = config.drillDown.valueFunc
        ? config.drillDown.valueFunc(
            // @ts-expect-error - partial mock of data
            {
              metricValue: 1500
            }
          )
        : undefined
      expect(res).toEqual({
        attributes: {
          'data-sort-value': 1500
        },
        text: '1,500'
      })
    })

    it('should format date for Submissions', () => {
      const config = MetricsTileConfig[FormMetricName.Submissions]
      const res = config.drillDown.valueFunc
        ? config.drillDown.valueFunc(
            // @ts-expect-error - partial mock of data
            {
              metricValue: 1500
            }
          )
        : undefined
      expect(res).toEqual({
        attributes: {
          'data-sort-value': 1500
        },
        text: '1,500'
      })
    })
  })

  describe('pluraliseNoun', () => {
    it.each([
      ['copy', 2, 'copies'],
      ['copy', 0, 'copies'],
      ['copy', 1, 'copy'],
      ['day', 2, 'days'],
      ['key', 2, 'keys'],
      ['copied form', 2, 'copied forms'],
      ['copied form', 1, 'copied form'],
      ['', 2, '']
    ])(
      'should turn "%s" with a count of %d into "%s"',
      (noun, count, expected) => {
        expect(pluraliseNoun(noun, count)).toBe(expected)
      }
    )
  })

  describe('collateSpecificTileCounts', () => {
    const periodNames = {
      ariaPeriodName: 'previous 7 days',
      straplinePeriodName: 'last week',
      slug: 'last-7-days'
    }

    it('should pluralise a noun ending in "y" in the strapline', () => {
      const result = collateSpecificTileCounts(
        { [CopyFormMetricName.CopyFormTopForm]: { count: 5 } },
        { [CopyFormMetricName.CopyFormTopForm]: { count: 2 } },
        CopyFormMetricName.CopyFormTopForm,
        periodNames,
        undefined,
        undefined
      )

      expect(result.strapline).toBe('3 more copies  than last week')
    })

    it('should keep a noun ending in "y" whole when the change is 1', () => {
      const result = collateSpecificTileCounts(
        { [CopyFormMetricName.CopyFormTopForm]: { count: 3 } },
        { [CopyFormMetricName.CopyFormTopForm]: { count: 2 } },
        CopyFormMetricName.CopyFormTopForm,
        periodNames,
        undefined,
        undefined
      )

      expect(result.strapline).toBe('1 more copy  than last week')
    })
  })

  describe('mapReportPeriods', () => {
    it('should give each period its dates, counts and period names', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ (
        /** @type {unknown} */ ({
          updatedAt: new Date('2026-01-15T12:30:00.000Z'),
          earliestDate: new Date('2025-12-01T12:30:00.000Z'),
          last7Days: { a: 1 },
          prev7Days: { a: 2 },
          last30Days: { a: 3 },
          prev30Days: { a: 4 },
          allTime: { a: 5 },
          prevYear: { a: 6 }
        })
      )

      const result = mapReportPeriods(totals, tilePeriodNames, (period) => ({
        ...period,
        fromDate: period.dateRange.fromDate?.toISOString(),
        toDate: period.dateRange.toDate?.toISOString()
      }))

      expect(result.last7Days).toMatchObject({
        key: 'last7Days',
        title: 'Last 7 days',
        currPeriod: { a: 1 },
        prevPeriod: { a: 2 },
        periodNames: tilePeriodNames.last7Days
      })
      expect(result.last30Days).toMatchObject({
        key: 'last30Days',
        title: 'Last 30 days',
        currPeriod: { a: 3 },
        prevPeriod: { a: 4 },
        periodNames: tilePeriodNames.last30Days
      })
      expect(result.allTime).toMatchObject({
        key: 'allTime',
        title: 'All time',
        currPeriod: { a: 5 },
        prevPeriod: { a: 6 },
        periodNames: tilePeriodNames.allTime,
        fromDate: '2025-12-01T12:30:00.000Z'
      })
      expect(result.last7Days.toDate).toBe(result.allTime.toDate)
      expect(
        new Date(String(result.last7Days.toDate)).getTime() -
          new Date(String(result.last7Days.fromDate)).getTime()
      ).toBe(7 * 24 * 60 * 60 * 1000)
    })
  })

  describe('createTiles', () => {
    it('should create a tile for each definition, keyed by metric name', () => {
      const tiles = createTiles(
        [
          { metricName: SigninMetricName.Registration, title: 'Registrations' },
          {
            metricName: SigninMetricName.TooManyCodeRequests,
            title: 'Too many',
            options: { invertColours: true }
          }
        ],
        {
          currPeriod: { [SigninMetricName.TooManyCodeRequests]: { count: 2 } },
          prevPeriod: undefined,
          periodNames: tilePeriodNames.last7Days,
          language: undefined
        }
      )

      expect(Object.keys(tiles)).toEqual([
        SigninMetricName.Registration,
        SigninMetricName.TooManyCodeRequests
      ])
      expect(tiles[SigninMetricName.Registration]).toMatchObject({
        title: 'Registrations',
        count: 0
      })
      expect(tiles[SigninMetricName.TooManyCodeRequests]).toMatchObject({
        title: 'Too many',
        count: 2,
        invertDirectionColours: true
      })
    })
  })

  describe('mapFunctionalAreaMetrics', () => {
    it('should map each period to half-width tiles with the subtitle', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ (
        /** @type {unknown} */ ({
          updatedAt: new Date('2026-01-15T12:30:00.000Z'),
          last7Days: { [SigninMetricName.Registration]: { count: 4 } }
        })
      )

      const result = mapFunctionalAreaMetrics(
        totals,
        tilePeriodNames,
        'A subtitle',
        [{ metricName: SigninMetricName.Registration, title: 'Registrations' }]
      )

      expect(result.last7Days).toMatchObject({
        fromDate: '8 January 2026',
        toDate: '15 January 2026',
        title: 'Last 7 days',
        subtitle: 'A subtitle',
        tiles: {
          [SigninMetricName.Registration]: {
            count: 4,
            classes: HALF_WIDTH_TILE_CLASSES
          }
        }
      })
      expect(result.allTime.fromDate).toBeUndefined()
    })
  })
})

/**
 * @import { FormOverviewMetric, FormTotalsMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
