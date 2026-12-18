import {
  CopyFormMetricName,
  CopyPageMetricName,
  FormMetricType,
  FunctionalAreaType
} from '@defra/forms-model'

import {
  mapCopyActivityFormRows,
  mapCopyActivityMetrics
} from '~/src/models/admin/metrics-copy-activity.js'
import { copyPageConfig } from '~/src/models/admin/metrics-copy-page.js'
import { tilePeriodNames } from '~/src/models/admin/metrics.js'

describe('metrics-copy-page', () => {
  const totals = /** @type {FunctionalAreaTotalsMetric} */ (
    /** @type {unknown} */ ({
      type: FormMetricType.FunctionalAreaTotalsMetric,
      area: FunctionalAreaType.CopyPage,
      earliestDate: new Date('2025-12-01'),
      updatedAt: new Date('2026-05-01T10:00:00.000Z'),
      last7Days: {
        [CopyPageMetricName.CopyPage]: {
          count: 5,
          countsPerForm: { 'form-a': 4, 'form-b': 1 },
          // Copy page isn't split by source status, so these are ignored
          countsPerFormStatus: { 'form-a': { live: 4 } }
        },
        // Counts for another copy activity must be ignored
        [CopyFormMetricName.CopyForm]: {
          count: 9,
          countsPerForm: { 'form-c': 9 }
        }
      },
      prev7Days: {
        [CopyPageMetricName.CopyPage]: {
          count: 1,
          countsPerForm: { 'form-a': 1 }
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

  it('should use the copy page metrics and titles', () => {
    expect(copyPageConfig).toEqual({
      metricName: CopyPageMetricName.CopyPage,
      topFormMetricName: CopyPageMetricName.CopyPageTopForm,
      title: 'Pages copied',
      topFormTitle: 'Form copied from most often',
      subtitle: expect.stringContaining('how many pages people copied'),
      copiedItemNoun: 'page',
      sectionDescription: expect.stringContaining('Copy page'),
      tableTitle: 'Forms that pages were copied from',
      tableDescription: expect.stringContaining('copied at least one page'),
      countColumnTitle: 'Pages copied'
    })
  })

  it('should build rows from the copy page counts per form only', () => {
    const rows = mapCopyActivityFormRows(copyPageConfig, { totals, overview })

    expect(rows.last7Days.map((row) => [row.formName, row.count])).toEqual([
      ['Form A', 4],
      ['Form not found', 1]
    ])
    expect(rows.last7Days.map((row) => row.status)).toEqual([
      undefined,
      undefined
    ])
    expect(rows.last30Days).toEqual([])
    expect(rows.allTime).toEqual([])
  })

  it('should build the copy page tiles for each period', () => {
    const result = mapCopyActivityMetrics(
      copyPageConfig,
      totals,
      tilePeriodNames,
      mapCopyActivityFormRows(copyPageConfig, { totals, overview })
    )

    expect(result.last7Days.subtitle).toBe(copyPageConfig.subtitle)
    expect(result.last7Days.tiles[CopyPageMetricName.CopyPage]).toMatchObject({
      title: 'Pages copied',
      count: 5
    })
    expect(
      result.last7Days.tiles[CopyPageMetricName.CopyPageTopForm]
    ).toMatchObject({
      title: 'Form copied from most often',
      count: 4,
      strapline: '3 more copied pages  than last week',
      topForm: { name: 'Form A', organisation: 'Org A' }
    })
    expect(Object.keys(result.allTime.tiles)).toEqual([
      CopyPageMetricName.CopyPage,
      CopyPageMetricName.CopyPageTopForm
    ])
  })
})

/**
 * @import { FormOverviewMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
