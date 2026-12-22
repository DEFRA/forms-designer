import { CopyPageMetricName } from '@defra/forms-model'
import { format, startOfDay, subDays } from 'date-fns'

import {
  ALL_TIME_TEXT,
  COPY_PAGE_SUB_TITLE,
  COPY_PAGE_TITLE,
  COPY_PAGE_TOP_FORM_TITLE,
  FORM_NOT_FOUND,
  FULL_DATE_MASK,
  LAST_30_DAYS_TEXT,
  LAST_7_DAYS_TEXT,
  SEVEN_DAYS,
  THIRTY_DAYS
} from '~/src/models/admin/metrics-constants.js'
import { createTile } from '~/src/models/admin/metrics-helper.js'

/**
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {{ last7Days: PeriodName, last30Days: PeriodName, allTime: PeriodName }} tilePeriodNames
 * @param {{ last7Days: CopyPageFormRow[], last30Days: CopyPageFormRow[], allTime: CopyPageFormRow[] }} formRows - table rows for each period, most copied first
 */
export function mapCopyPageMetrics(totals, tilePeriodNames, formRows) {
  const reportMorning = startOfDay(totals.updatedAt)
  const sevenDaysAgo = subDays(reportMorning, SEVEN_DAYS)
  const thirtyDaysAgo = subDays(reportMorning, THIRTY_DAYS)

  const last7Days = mapCopyPageTiles(
    { fromDate: sevenDaysAgo, toDate: reportMorning },
    LAST_7_DAYS_TEXT,
    COPY_PAGE_SUB_TITLE,
    totals.last7Days,
    totals.prev7Days,
    tilePeriodNames.last7Days,
    formRows.last7Days.at(0)
  )

  const last30Days = mapCopyPageTiles(
    { fromDate: thirtyDaysAgo, toDate: reportMorning },
    LAST_30_DAYS_TEXT,
    COPY_PAGE_SUB_TITLE,
    totals.last30Days,
    totals.prev30Days,
    tilePeriodNames.last30Days,
    formRows.last30Days.at(0)
  )

  const allTime = mapCopyPageTiles(
    { fromDate: totals.earliestDate, toDate: reportMorning },
    ALL_TIME_TEXT,
    COPY_PAGE_SUB_TITLE,
    totals.allTime,
    totals.prevYear,
    tilePeriodNames.allTime,
    formRows.allTime.at(0)
  )

  return /** @type {{ last7Days: FormTilesView, last30Days: FormTilesView, allTime: FormTilesView }} */ ({
    last7Days,
    last30Days,
    allTime
  })
}

/**
 * @typedef {object} CopyPageFormRow
 * @property {string} formName - name of the form pages were copied from
 * @property {string} slug - slug of the form, for linking to the library
 * @property {string} organisation - organisation that owns the form
 * @property {number} count - number of times pages were copied from the form
 */

/**
 * Builds a lookup of form details (name, slug, organisation) keyed by form id
 * @param {FormOverviewMetric[] | undefined} overview
 * @returns {Map<string, { name: string, slug: string, organisation: string }>}
 */
function buildFormDetailsMap(overview) {
  const formMap = new Map()
  for (const form of overview ?? []) {
    if (!formMap.has(form.formId)) {
      formMap.set(form.formId, {
        name: form.summaryMetrics.name,
        slug: form.summaryMetrics.slug,
        organisation: form.summaryMetrics.organisation
      })
    }
  }
  return formMap
}

/**
 * Maps the per-form copy page counts of a period to table rows, most copied first
 * @param { Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric> | undefined } period
 * @param {Map<string, { name: string, slug: string, organisation: string }>} formMap
 * @returns {CopyPageFormRow[]}
 */
function mapPeriodRows(period, formMap) {
  const countsPerForm =
    period?.[CopyPageMetricName.CopyPage]?.countsPerForm ?? {}

  return Object.entries(countsPerForm)
    .map(([formId, count]) => {
      const form = formMap.get(formId) ?? FORM_NOT_FOUND
      return {
        formName: form.name,
        slug: form.slug,
        organisation: form.organisation,
        count
      }
    })
    .sort((a, b) => b.count - a.count || a.formName.localeCompare(b.formName))
}

/**
 * @param {{ overview?: FormOverviewMetric[], totals?: FunctionalAreaTotalsMetric }} metrics
 * @returns {{ last7Days: CopyPageFormRow[], last30Days: CopyPageFormRow[], allTime: CopyPageFormRow[] }}
 */
export function mapCopyPageFormRows(metrics) {
  const formMap = buildFormDetailsMap(metrics.overview)

  return {
    last7Days: mapPeriodRows(metrics.totals?.last7Days, formMap),
    last30Days: mapPeriodRows(metrics.totals?.last30Days, formMap),
    allTime: mapPeriodRows(metrics.totals?.allTime, formMap)
  }
}

/**
 * Adds the 'top form' count to a period: the copy page count of the form that pages were
 * copied from most often, i.e. the count shown in the first row of that period's table
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } period
 * @returns { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined }
 */
export function withTopFormCount(period) {
  if (!period) {
    return period
  }

  const countsPerForm = period[CopyPageMetricName.CopyPage]?.countsPerForm ?? {}
  const topFormCount = Math.max(0, ...Object.values(countsPerForm))

  return {
    ...period,
    [CopyPageMetricName.CopyPageTopForm]: { count: topFormCount }
  }
}

/**
 * @param {{ fromDate: Date | undefined, toDate: Date | undefined }} dateRange
 * @param {string} title
 * @param { string | undefined } subtitle
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } currPeriod
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } prevPeriod
 * @param {PeriodName} periodNames
 * @param {CopyPageFormRow} [topFormRow] - the form pages were copied from most often in the period
 */
export function mapCopyPageTiles(
  dateRange,
  title,
  subtitle,
  currPeriod,
  prevPeriod,
  periodNames,
  topFormRow
) {
  const commonParams = {
    currPeriod: withTopFormCount(currPeriod),
    prevPeriod: withTopFormCount(prevPeriod),
    periodNames,
    classes: 'govuk-grid-column-one-half',
    language: undefined
  }
  return /** @type {FormTilesView} */ ({
    fromDate: dateRange.fromDate
      ? format(dateRange.fromDate, FULL_DATE_MASK)
      : undefined,
    toDate: dateRange.toDate
      ? format(dateRange.toDate, FULL_DATE_MASK)
      : undefined,
    title,
    subtitle,
    tiles: {
      [CopyPageMetricName.CopyPage]: createTile(
        COPY_PAGE_TITLE,
        CopyPageMetricName.CopyPage,
        commonParams
      ),
      [CopyPageMetricName.CopyPageTopForm]: {
        ...createTile(
          COPY_PAGE_TOP_FORM_TITLE,
          CopyPageMetricName.CopyPageTopForm,
          commonParams
        ),
        topForm: topFormRow
          ? {
              name: topFormRow.formName,
              organisation: topFormRow.organisation
            }
          : undefined
      }
    }
  })
}

/**
 * @import { FormOverviewMetric, FunctionalAreaMetricName, FunctionalAreaTotalMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 * @import { FormTilesView, PeriodName } from '~/src/models/admin/metrics-types.js'
 */
