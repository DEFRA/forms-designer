import {
  CopyPageMetricName,
  FormMetricType,
  FormStatus,
  FunctionalAreaType
} from '@defra/forms-model'

import {
  getTopFormRow,
  mapCopyActivityFormRows,
  mapCopyActivityMetrics,
  mapCopyActivityTiles,
  withTopFormCount
} from '~/src/models/admin/metrics-copy-activity.js'
import { copyPageConfig as config } from '~/src/models/admin/metrics-copy-page.js'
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

describe('metrics-copy-activity', () => {
  describe('mapCopyActivityFormRows', () => {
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
      const rows = mapCopyActivityFormRows(config, { totals, overview })

      expect(rows.last7Days).toEqual([
        {
          formId: 'form-b',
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
      const rows = mapCopyActivityFormRows(config, { totals, overview: [] })

      expect(rows.last7Days).toEqual([
        {
          formId: 'form-b',
          formName: 'Form not found',
          slug: 'not-found',
          organisation: 'Unknown',
          count: 1
        }
      ])
    })

    it('should use the first overview record when a form has more than one', () => {
      const rows = mapCopyActivityFormRows(config, {
        totals,
        overview: [
          buildOverview('form-b', 'Form B renamed', FormStatus.Draft),
          buildOverview('form-b', 'Form B', FormStatus.Live)
        ]
      })

      expect(rows.last7Days[0].formName).toBe('Form B renamed')
    })

    it('should sort rows with equal counts by form name', () => {
      const rows = mapCopyActivityFormRows(config, {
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
      expect(mapCopyActivityFormRows(config, {})).toEqual({
        last7Days: [],
        last30Days: [],
        allTime: []
      })
    })
  })

  describe('withTopFormCount', () => {
    it('should add the count of the most copied form', () => {
      const period = buildPeriod({ 'form-a': 5, 'form-b': 2 })

      expect(withTopFormCount(config, period)).toEqual({
        ...period,
        [CopyPageMetricName.CopyPageTopForm]: { count: 5 }
      })
    })

    it('should use a count of zero when no pages were copied', () => {
      expect(withTopFormCount(config, {})).toEqual({
        [CopyPageMetricName.CopyPageTopForm]: { count: 0 }
      })
    })

    it('should return undefined for a missing period', () => {
      expect(withTopFormCount(config, undefined)).toBeUndefined()
    })
  })

  describe('mapCopyActivityMetrics', () => {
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

      const result = mapCopyActivityMetrics(
        config,
        totals,
        tilePeriodNames,
        mapCopyActivityFormRows(config, { totals, overview })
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

      const result = mapCopyActivityMetrics(
        config,
        totals,
        tilePeriodNames,
        mapCopyActivityFormRows(config, { totals, overview })
      )

      const tile = result.last7Days.tiles[CopyPageMetricName.CopyPageTopForm]
      expect(tile.count).toBe(0)
      expect(tile.topForm).toBeUndefined()
    })
  })

  describe('mapCopyActivityTiles', () => {
    it('should leave the dates out when the date range is not known', () => {
      const result = mapCopyActivityTiles(config, {
        key: 'allTime',
        title: 'All time',
        dateRange: { fromDate: undefined, toDate: undefined },
        currPeriod: undefined,
        prevPeriod: undefined,
        periodNames: tilePeriodNames.allTime
      })

      expect(result.fromDate).toBeUndefined()
      expect(result.toDate).toBeUndefined()
      expect(result.subtitle).toBe(config.subtitle)
      expect(result.tiles[CopyPageMetricName.CopyPageTopForm]).toMatchObject({
        count: 0,
        topForm: undefined
      })
    })
  })

  describe('mapCopyActivityFormRows with missing forms', () => {
    it('should keep a row for each missing form when counts and names are equal', () => {
      const rows = mapCopyActivityFormRows(config, {
        totals: /** @type {FunctionalAreaTotalsMetric} */ (
          /** @type {unknown} */ ({
            last7Days: {
              [config.metricName]: {
                count: 2,
                countsPerForm: { 'deleted-1': 1, 'deleted-2': 1 }
              }
            }
          })
        ),
        overview: []
      })

      expect(rows.last7Days.map((row) => [row.formId, row.formName])).toEqual([
        ['deleted-1', 'Form not found'],
        ['deleted-2', 'Form not found']
      ])
    })
  })

  describe('mapCopyActivityFormRows split by source status', () => {
    const splitConfig = { ...config, splitBySourceStatus: true }

    /**
     * @param {Record<string, number>} countsPerForm
     * @param {Record<string, Record<string, number>>} [countsPerFormStatus]
     */
    function buildTotals(countsPerForm, countsPerFormStatus) {
      return /** @type {FunctionalAreaTotalsMetric} */ (
        /** @type {unknown} */ ({
          last7Days: {
            [config.metricName]: {
              count: 0,
              countsPerForm,
              countsPerFormStatus
            }
          }
        })
      )
    }

    it('should add a row for each source status of a form, most copied first', () => {
      const rows = mapCopyActivityFormRows(splitConfig, {
        totals: buildTotals(
          { 'form-a': 5, 'form-b': 3 },
          { 'form-a': { draft: 1, live: 4 }, 'form-b': { draft: 3 } }
        ),
        overview
      })

      expect(rows.last7Days).toEqual([
        {
          formId: 'form-a',
          formName: 'Form A',
          slug: 'form-a-slug',
          organisation: 'Form A org',
          status: 'Live',
          count: 4
        },
        {
          formId: 'form-b',
          formName: 'Form B',
          slug: 'form-b-slug',
          organisation: 'Form B org',
          status: 'Draft',
          count: 3
        },
        {
          formId: 'form-a',
          formName: 'Form A',
          slug: 'form-a-slug',
          organisation: 'Form A org',
          status: 'Draft',
          count: 1
        }
      ])
    })

    it('should show counts without a source status as "Unknown"', () => {
      const rows = mapCopyActivityFormRows(splitConfig, {
        totals: buildTotals(
          { 'form-a': 5, 'form-b': 2 },
          { 'form-a': { live: 3 } }
        ),
        overview
      })

      expect(
        rows.last7Days.map((row) => [row.formName, row.status, row.count])
      ).toEqual([
        ['Form A', 'Live', 3],
        ['Form A', 'Unknown', 2],
        ['Form B', 'Unknown', 2]
      ])
    })

    it('should leave out statuses with no copies and show unrecognised statuses as "Unknown"', () => {
      const rows = mapCopyActivityFormRows(splitConfig, {
        totals: buildTotals(
          { 'form-a': 3 },
          { 'form-a': { draft: 0, live: 2, archived: 1 } }
        ),
        overview
      })

      expect(rows.last7Days.map((row) => [row.status, row.count])).toEqual([
        ['Live', 2],
        ['Unknown', 1]
      ])
    })
  })

  describe('getTopFormRow', () => {
    /**
     * @param {string} formId
     * @param {string} formName
     * @param {number} count
     * @param {string} [status]
     * @returns {CopyActivityFormRow}
     */
    function row(formId, formName, count, status) {
      return {
        formId,
        formName,
        slug: formId,
        organisation: 'Org',
        count,
        ...(status ? { status } : {})
      }
    }

    it('should add up the rows of a form split by source status', () => {
      const topForm = getTopFormRow([
        row('form-b', 'Form B', 4, 'Live'),
        row('form-a', 'Form A', 3, 'Live'),
        row('form-a', 'Form A', 2, 'Draft')
      ])

      expect(topForm).toMatchObject({ formId: 'form-a', count: 5 })
    })

    it('should pick the form name first alphabetically when totals are equal', () => {
      const topForm = getTopFormRow([
        row('form-b', 'Form B', 2),
        row('form-a', 'Form A', 2)
      ])

      expect(topForm).toMatchObject({ formId: 'form-a', count: 2 })
    })

    it('should return undefined when there are no rows', () => {
      expect(getTopFormRow([])).toBeUndefined()
    })
  })
})

/**
 * @import { CopyActivityFormRow } from '~/src/models/admin/metrics-copy-activity.js'
 * @import { FormOverviewMetric, FunctionalAreaMetricName, FunctionalAreaTotalMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
