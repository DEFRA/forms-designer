import { FormStatus } from '@defra/forms-model'
import { format, startOfDay, subDays } from 'date-fns'

import {
  ALL_TIME_TEXT,
  FORM_NOT_FOUND,
  FULL_DATE_MASK,
  LAST_30_DAYS_TEXT,
  LAST_7_DAYS_TEXT,
  SEVEN_DAYS,
  THIRTY_DAYS
} from '~/src/models/admin/metrics-constants.js'
import { createTile } from '~/src/models/admin/metrics-helper.js'

/**
 * Shared metrics for 'copy' activities, such as copy page and copy form: a total count tile,
 * a tile for the form copied from most often, and a table of the forms copied from in each period
 */

/**
 * @typedef {object} CopyActivityConfig
 * @property {FunctionalAreaMetricName} metricName - metric holding the total count and the counts per form
 * @property {FunctionalAreaMetricName} topFormMetricName - metric for the 'form copied from most often' tile
 * @property {string} title - title of the total count tile
 * @property {string} topFormTitle - title of the 'form copied from most often' tile
 * @property {string} subtitle - text underneath each period's title
 * @property {boolean} [splitBySourceStatus] - show a row per form and status of the form copied from (e.g. draft or live), instead of a row per form
 */

/**
 * @typedef {object} CopyActivityFormRow
 * @property {string} formId - id of the form copied from
 * @property {string} formName - name of the form copied from
 * @property {string} slug - slug of the form, for linking to the library
 * @property {string} organisation - organisation that owns the form
 * @property {number} count - number of times the form was copied from
 * @property {string} [status] - status of the form when it was copied (e.g. 'Draft' or 'Live'), when split by source status
 */

/**
 * Per-form totals, split by the status of the form copied from
 * TODO: use FunctionalAreaTotalMetric alone once a forms-model release includes countsPerFormStatus
 * @typedef {FunctionalAreaTotalMetric & { countsPerFormStatus?: Record<string, Partial<Record<FormStatus, number>>> }} CopyActivityTotalMetric
 */

/**
 * Text shown in the 'Source' column for each form status
 * @type {Record<string, string>}
 */
const SOURCE_STATUS_TEXT = {
  [FormStatus.Draft]: 'Draft',
  [FormStatus.Live]: 'Live'
}

const UNKNOWN_SOURCE_STATUS_TEXT = 'Unknown'

/**
 * @typedef {{ last7Days: CopyActivityFormRow[], last30Days: CopyActivityFormRow[], allTime: CopyActivityFormRow[] }} CopyActivityFormRows
 */

/**
 * @param {CopyActivityConfig} config
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {{ last7Days: PeriodName, last30Days: PeriodName, allTime: PeriodName }} tilePeriodNames
 * @param {CopyActivityFormRows} formRows - table rows for each period, most copied first
 */
export function mapCopyActivityMetrics(
  config,
  totals,
  tilePeriodNames,
  formRows
) {
  const reportMorning = startOfDay(totals.updatedAt)
  const sevenDaysAgo = subDays(reportMorning, SEVEN_DAYS)
  const thirtyDaysAgo = subDays(reportMorning, THIRTY_DAYS)

  const last7Days = mapCopyActivityTiles(
    config,
    { fromDate: sevenDaysAgo, toDate: reportMorning },
    LAST_7_DAYS_TEXT,
    totals.last7Days,
    totals.prev7Days,
    tilePeriodNames.last7Days,
    getTopFormRow(formRows.last7Days)
  )

  const last30Days = mapCopyActivityTiles(
    config,
    { fromDate: thirtyDaysAgo, toDate: reportMorning },
    LAST_30_DAYS_TEXT,
    totals.last30Days,
    totals.prev30Days,
    tilePeriodNames.last30Days,
    getTopFormRow(formRows.last30Days)
  )

  const allTime = mapCopyActivityTiles(
    config,
    { fromDate: totals.earliestDate, toDate: reportMorning },
    ALL_TIME_TEXT,
    totals.allTime,
    totals.prevYear,
    tilePeriodNames.allTime,
    getTopFormRow(formRows.allTime)
  )

  return /** @type {{ last7Days: FormTilesView, last30Days: FormTilesView, allTime: FormTilesView }} */ ({
    last7Days,
    last30Days,
    allTime
  })
}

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
 * Splits a form's count by the status of the form when it was copied. Any part of the count
 * without a status (e.g. recorded before the status was captured) is shown as 'Unknown'
 * @param {number} count - total count for the form
 * @param { Partial<Record<FormStatus, number>> | undefined } countsByStatus
 * @returns {{ status: string, count: number }[]}
 */
function splitCountBySourceStatus(count, countsByStatus) {
  const statusCounts = Object.entries(countsByStatus ?? {})
    .filter(([, statusCount]) => statusCount > 0)
    .map(([status, statusCount]) => ({
      status: SOURCE_STATUS_TEXT[status] ?? UNKNOWN_SOURCE_STATUS_TEXT,
      count: statusCount
    }))

  const countWithStatus = statusCounts.reduce(
    (total, statusCount) => total + statusCount.count,
    0
  )
  const countWithoutStatus = count - countWithStatus

  if (countWithoutStatus > 0) {
    statusCounts.push({
      status: UNKNOWN_SOURCE_STATUS_TEXT,
      count: countWithoutStatus
    })
  }

  return statusCounts
}

/**
 * Maps the per-form counts of a period to table rows, most copied first. When the config
 * asks for it, each form has a row per status of the form copied from
 * @param {CopyActivityConfig} config
 * @param { Partial<Record<FunctionalAreaMetricName, CopyActivityTotalMetric>> | undefined } period
 * @param {Map<string, { name: string, slug: string, organisation: string }>} formMap
 * @returns {CopyActivityFormRow[]}
 */
function mapPeriodRows(config, period, formMap) {
  const metric = period?.[config.metricName]
  const countsPerForm = metric?.countsPerForm ?? {}

  /** @type {CopyActivityFormRow[]} */
  const rows = Object.entries(countsPerForm).flatMap(([formId, count]) => {
    const form = formMap.get(formId) ?? FORM_NOT_FOUND
    const formDetails = {
      formId,
      formName: form.name,
      slug: form.slug,
      organisation: form.organisation
    }

    if (!config.splitBySourceStatus) {
      return [{ ...formDetails, count }]
    }

    return splitCountBySourceStatus(
      count,
      metric?.countsPerFormStatus?.[formId]
    ).map((statusCount) => ({ ...formDetails, ...statusCount }))
  })

  return rows.sort(
    (a, b) =>
      b.count - a.count ||
      a.formName.localeCompare(b.formName) ||
      (a.status ?? '').localeCompare(b.status ?? '')
  )
}

/**
 * Finds the form copied from most often, adding up its rows when they are split by source status
 * @param {CopyActivityFormRow[]} rows
 * @returns { CopyActivityFormRow | undefined } the form's first row, with the form's total count
 */
export function getTopFormRow(rows) {
  /** @type {Map<string, CopyActivityFormRow>} */
  const formTotals = new Map()
  for (const row of rows) {
    const existing = formTotals.get(row.formId)
    formTotals.set(row.formId, {
      ...(existing ?? row),
      count: (existing?.count ?? 0) + row.count
    })
  }

  return Array.from(formTotals.values()).sort(
    (a, b) => b.count - a.count || a.formName.localeCompare(b.formName)
  )[0]
}

/**
 * @param {CopyActivityConfig} config
 * @param {{ overview?: FormOverviewMetric[], totals?: FunctionalAreaTotalsMetric }} metrics
 * @returns {CopyActivityFormRows}
 */
export function mapCopyActivityFormRows(config, metrics) {
  const formMap = buildFormDetailsMap(metrics.overview)

  return {
    last7Days: mapPeriodRows(config, metrics.totals?.last7Days, formMap),
    last30Days: mapPeriodRows(config, metrics.totals?.last30Days, formMap),
    allTime: mapPeriodRows(config, metrics.totals?.allTime, formMap)
  }
}

/**
 * Adds the 'top form' count to a period: the count of the form copied from most often,
 * i.e. the count shown in the first row of that period's table
 * @param {CopyActivityConfig} config
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } period
 * @returns { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined }
 */
export function withTopFormCount(config, period) {
  if (!period) {
    return period
  }

  const countsPerForm = period[config.metricName]?.countsPerForm ?? {}
  const topFormCount = Math.max(0, ...Object.values(countsPerForm))

  return {
    ...period,
    [config.topFormMetricName]: { count: topFormCount }
  }
}

/**
 * @param {CopyActivityConfig} config
 * @param {{ fromDate: Date | undefined, toDate: Date | undefined }} dateRange
 * @param {string} title
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } currPeriod
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } prevPeriod
 * @param {PeriodName} periodNames
 * @param {CopyActivityFormRow} [topFormRow] - the form copied from most often in the period
 */
export function mapCopyActivityTiles(
  config,
  dateRange,
  title,
  currPeriod,
  prevPeriod,
  periodNames,
  topFormRow
) {
  const commonParams = {
    currPeriod: withTopFormCount(config, currPeriod),
    prevPeriod: withTopFormCount(config, prevPeriod),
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
    subtitle: config.subtitle,
    tiles: {
      [config.metricName]: createTile(
        config.title,
        config.metricName,
        commonParams
      ),
      [config.topFormMetricName]: {
        ...createTile(
          config.topFormTitle,
          config.topFormMetricName,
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
