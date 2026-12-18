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
import { copyFormConfig } from '~/src/models/admin/metrics-copy-form.js'
import { tilePeriodNames } from '~/src/models/admin/metrics.js'

describe('metrics-copy-form', () => {
  const totals = /** @type {FunctionalAreaTotalsMetric} */ (
    /** @type {unknown} */ ({
      type: FormMetricType.FunctionalAreaTotalsMetric,
      area: FunctionalAreaType.CopyForm,
      earliestDate: new Date('2025-12-01'),
      updatedAt: new Date('2026-05-01T10:00:00.000Z'),
      last7Days: {
        [CopyFormMetricName.CopyForm]: {
          count: 5,
          countsPerForm: { 'form-a': 4, 'form-b': 1 },
          countsPerFormStatus: { 'form-a': { draft: 1, live: 3 } }
        },
        // Counts for another copy activity must be ignored
        [CopyPageMetricName.CopyPage]: {
          count: 9,
          countsPerForm: { 'form-c': 9 }
        }
      },
      prev7Days: {
        [CopyFormMetricName.CopyForm]: {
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

  it('should use the copy form metrics and titles', () => {
    expect(copyFormConfig).toEqual({
      metricName: CopyFormMetricName.CopyForm,
      topFormMetricName: CopyFormMetricName.CopyFormTopForm,
      title: 'Forms copied',
      topFormTitle: 'Form copied most often',
      subtitle: expect.stringContaining('how many forms people copied'),
      splitBySourceStatus: true,
      copiedItemNoun: 'form',
      sectionDescription: expect.stringContaining('Make a copy of this form'),
      tableTitle: 'Forms that were copied',
      tableDescription: expect.stringContaining('used as a copy source'),
      countColumnTitle: 'Times copied'
    })
  })

  it('should build rows from the copy form counts only, split by source status', () => {
    const rows = mapCopyActivityFormRows(copyFormConfig, { totals, overview })

    expect(
      rows.last7Days.map((row) => [row.formName, row.status, row.count])
    ).toEqual([
      ['Form A', 'Live', 3],
      ['Form A', 'Draft', 1],
      ['Form not found', 'Unknown', 1]
    ])
    expect(rows.last30Days).toEqual([])
    expect(rows.allTime).toEqual([])
  })

  it('should build the copy form tiles for each period', () => {
    const result = mapCopyActivityMetrics(
      copyFormConfig,
      totals,
      tilePeriodNames,
      mapCopyActivityFormRows(copyFormConfig, { totals, overview })
    )

    expect(result.last7Days.subtitle).toBe(copyFormConfig.subtitle)
    expect(result.last7Days.tiles[CopyFormMetricName.CopyForm]).toMatchObject({
      title: 'Forms copied',
      count: 5
    })
    expect(
      result.last7Days.tiles[CopyFormMetricName.CopyFormTopForm]
    ).toMatchObject({
      title: 'Form copied most often',
      count: 4,
      strapline: '3 more copies  than last week',
      topForm: { name: 'Form A', organisation: 'Org A' }
    })
    expect(Object.keys(result.allTime.tiles)).toEqual([
      CopyFormMetricName.CopyForm,
      CopyFormMetricName.CopyFormTopForm
    ])
  })
})

/**
 * @import { FormOverviewMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 */
