import { CopyAnswersMetricName } from '@defra/forms-model'

import {
  COPY_ANSWERS_FORMS_SUB_TITLE,
  COPY_ANSWERS_FORMS_TITLE,
  COPY_ANSWERS_SUBMISSIONS_TITLE
} from '~/src/models/admin/metrics-constants.js'
import { mapFunctionalAreaMetrics } from '~/src/models/admin/metrics-helper.js'

/**
 * Tiles shown on the copy answers tab
 * @type {TileDefinition[]}
 */
export const COPY_ANSWERS_TILES = [
  {
    metricName: CopyAnswersMetricName.CopyAnswersForm,
    title: COPY_ANSWERS_FORMS_TITLE
  },
  {
    metricName: CopyAnswersMetricName.CopyAnswersSubmission,
    title: COPY_ANSWERS_SUBMISSIONS_TITLE
  }
]

/**
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 */
export function mapCopyAnswersMetrics(totals, tilePeriodNames) {
  return mapFunctionalAreaMetrics(
    totals,
    tilePeriodNames,
    COPY_ANSWERS_FORMS_SUB_TITLE,
    COPY_ANSWERS_TILES
  )
}

/**
 * Maps the forms with copy answers to table rows, most submissions first, then by form name and status
 * @param {{ overview?: FormOverviewMetric[], totals?: FunctionalAreaTotalsMetric }} metrics
 * @returns {TableRowMetric[]}
 */
export function mapCopyAnswersFormRows(metrics) {
  return [...(metrics.overview ?? [])]
    .sort(
      (a, b) =>
        b.submissionsCount - a.submissionsCount ||
        String(a.summaryMetrics.name).localeCompare(
          String(b.summaryMetrics.name)
        ) ||
        a.formStatus.localeCompare(b.formStatus)
    )
    .map(
      (metric) =>
        /** @type {TableRowMetric} */ ({
          ...metric.summaryMetrics,
          formName: /** @type {string} */ (metric.summaryMetrics.name),
          submissions: metric.submissionsCount
        })
    )
}

/**
 * @import { FormOverviewMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 * @import { TableRowMetric, TileDefinition, TilePeriodNames } from '~/src/models/admin/metrics-types.js'
 */
