import {
  CopyPageMetricName,
  FormMetricType,
  FormStatus,
  FunctionalAreaType
} from '@defra/forms-model'

import {
  mapCopyPageFormRows,
  mapCopyPageMetrics,
  mapCopyPageTiles,
  withTopFormCount
} from '~/src/models/admin/metrics-copy-page.js'
import { tilePeriodNames } from '~/src/models/admin/metrics.js'

/**
 * @param {string} formId
 * @param {string} name
 * @param {FormStatus} formStatus
 * @returns {FormOverviewMetric}
 */
function buildOverview(formId, name, formStatus = FormStatus.Live) {
  return /** @type {FormOverviewMetric} */ (
    /** @type {unknown} */ ({
      formId,
      formStatus,
      summaryMetrics: {
        name,
        slug: `${formId}-slug`,
        organisation: `${name} org`
      },
      featureMetrics: { features: {} }
    })
  )
}

/**
 * @param {Record<string, number>} countsPerForm
 */
function buildPeriod(countsPerForm) {
  const count = Object.values(countsPerForm).reduce((a, b) => a + b, 0)
  return /** @type {Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>} */ ({
    [CopyPageMetricName.CopyPage]: { count, countsPerForm }
  })
}

const overview = [
  buildOverview('form-a', 'Form A'),
  buildOverview('form-b', 'Form B')
]

describe('metrics-copy-page', () => {
  describe('mapCopyPageFormRows', () => {
    const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
      type: FormMetricType.FunctionalAreaTotalsMetric,
      area: FunctionalAreaType.CopyPage,
      earliestDate: new Date('2025-12-01'),
      updatedAt: new Date('2026-05-01T10:00:00.000Z'),
      last7Days: buildPeriod({ 'form-b': 1 }),
      last30Days: buildPeriod({ 'form-a': 1, 'form-b': 2 }),
      allTime: buildPeriod({ 'form-a': 5, 'form-b': 2, 'form-deleted': 1 })
    })

    it('should map counts per form to rows with form details, most copied first', () => {
      const rows = mapCopyPageFormRows({ totals, overview })

      expect(rows.last7Days).toEqual([
        {
          formName: 'Form B',
          slug: 'form-b-slug',
          organisation: 'Form B org',
          count: 1
        }
      ])
      expect(rows.last30Days.map((row) => row.formName)).toEqual([
        'Form B',
        'Form A'
      ])
      expect(rows.allTime.map((row) => [row.formName, row.count])).toEqual([
        ['Form A', 5],
        ['Form B', 2],
        ['Form not found', 1]
      ])
    })

    it('should use "Form not found" details for forms missing from the overview', () => {
      const rows = mapCopyPageFormRows({ totals, overview: [] })

      expect(rows.last7Days).toEqual([
        {
          formName: 'Form not found',
          slug: 'not-found',
          organisation: 'Unknown',
          count: 1
        }
      ])
    })

    it('should use the first overview record when a form has more than one', () => {
      const rows = mapCopyPageFormRows({
        totals,
        overview: [
          buildOverview('form-b', 'Form B renamed', FormStatus.Draft),
          buildOverview('form-b', 'Form B', FormStatus.Live)
        ]
      })

      expect(rows.last7Days[0].formName).toBe('Form B renamed')
    })

    it('should sort rows with equal counts by form name', () => {
      const rows = mapCopyPageFormRows({
        totals: {
          ...totals,
          last7Days: buildPeriod({ 'form-b': 1, 'form-a': 1 })
        },
        overview
      })

      expect(rows.last7Days.map((row) => row.formName)).toEqual([
        'Form A',
        'Form B'
      ])
    })

    it('should return empty rows when there are no totals', () => {
      expect(mapCopyPageFormRows({})).toEqual({
        last7Days: [],
        last30Days: [],
        allTime: []
      })
    })
  })

  describe('withTopFormCount', () => {
    it('should add the count of the most copied form', () => {
      const period = buildPeriod({ 'form-a': 5, 'form-b': 2 })

      expect(withTopFormCount(period)).toEqual({
        ...period,
        [CopyPageMetricName.CopyPageTopForm]: { count: 5 }
      })
    })

    it('should use a count of zero when no pages were copied', () => {
      expect(withTopFormCount({})).toEqual({
        [CopyPageMetricName.CopyPageTopForm]: { count: 0 }
      })
    })

    it('should return undefined for a missing period', () => {
      expect(withTopFormCount(undefined)).toBeUndefined()
    })
  })

  describe('mapCopyPageMetrics', () => {
    it('should show the most copied form count in the top form tile, compared with the previous period', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        type: FormMetricType.FunctionalAreaTotalsMetric,
        area: FunctionalAreaType.CopyPage,
        earliestDate: new Date('2025-12-01'),
        updatedAt: new Date('2026-05-01T10:00:00.000Z'),
        last7Days: buildPeriod({ 'form-a': 4, 'form-b': 6 }),
        prev7Days: buildPeriod({ 'form-a': 2 }),
        last30Days: buildPeriod({ 'form-a': 9, 'form-b': 6 }),
        allTime: buildPeriod({ 'form-a': 12 })
      })

      const result = mapCopyPageMetrics(
        totals,
        tilePeriodNames,
        mapCopyPageFormRows({ totals, overview })
      )

      expect(
        result.last7Days.tiles[CopyPageMetricName.CopyPageTopForm]
      ).toMatchObject({
        count: 6,
        changeSymbol: '+',
        changeValue: 4,
        topForm: { name: 'Form B', organisation: 'Form B org' }
      })
      expect(
        result.last30Days.tiles[CopyPageMetricName.CopyPageTopForm]
      ).toMatchObject({ count: 9, changeSymbol: '+', changeValue: 9 })
      expect(
        result.allTime.tiles[CopyPageMetricName.CopyPageTopForm]
      ).toMatchObject({
        count: 12,
        topForm: { name: 'Form A', organisation: 'Form A org' }
      })
      expect(result.last7Days.tiles[CopyPageMetricName.CopyPage]).toMatchObject(
        { count: 10 }
      )
    })

    it('should leave out the top form when no pages were copied in the period', () => {
      const totals = /** @type {FunctionalAreaTotalsMetric} */ ({
        type: FormMetricType.FunctionalAreaTotalsMetric,
        area: FunctionalAreaType.CopyPage,
        earliestDate: new Date('2025-12-01'),
        updatedAt: new Date('2026-05-01T10:00:00.000Z')
      })

      const result = mapCopyPageMetrics(
        totals,
        tilePeriodNames,
        mapCopyPageFormRows({ totals, overview })
      )

      const tile = result.last7Days.tiles[CopyPageMetricName.CopyPageTopForm]
      expect(tile.count).toBe(0)
      expect(tile.topForm).toBeUndefined()
    })
  })

  describe('mapCopyPageTiles', () => {
    it('should leave the dates out when the date range is not known', () => {
      const result = mapCopyPageTiles(
        { fromDate: undefined, toDate: undefined },
        'All time',
        undefined,
        undefined,
        undefined,
        tilePeriodNames.allTime
      )

      expect(result.fromDate).toBeUndefined()
      expect(result.toDate).toBeUndefined()
      expect(result.tiles[CopyPageMetricName.CopyPageTopForm]).toMatchObject({
        count: 0,
        topForm: undefined
      })
    })
  })
})

/**
 * @import { FormOverviewMetric, FunctionalAreaMetricName, FunctionalAreaTotalMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
