import { FormStatus } from '@defra/forms-model'

import { FORM_NOT_FOUND } from '~/src/models/admin/metrics-constants.js'
import {
  mapFunctionalAreaTiles,
  mapReportPeriods
} from '~/src/models/admin/metrics-helper.js'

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
 * @property {string} copiedItemNoun - what is copied, e.g. 'page', used in the 'form copied from most often' tile
 * @property {string} sectionDescription - text underneath the tiles' heading
 * @property {string} tableTitle - heading of the table of forms copied from
 * @property {string} tableDescription - text underneath the table heading
 * @property {string} countColumnTitle - heading of the table's count column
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
 * Text shown in the 'Source' column for each form status
 * @type {Record<string, string>}
 */
const SOURCE_STATUS_TEXT = {
  [FormStatus.Draft]: 'Draft',
  [FormStatus.Live]: 'Live'
}

const UNKNOWN_SOURCE_STATUS_TEXT = 'Unknown'

/**
 * @typedef {ByReportPeriod<CopyActivityFormRow[]>} CopyActivityFormRows
 */

/**
 * @param {CopyActivityConfig} config
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 * @param {CopyActivityFormRows} formRows - table rows for each period, most copied first
 * @returns {ByReportPeriod<FormTilesView>}
 */
export function mapCopyActivityMetrics(
  config,
  totals,
  tilePeriodNames,
  formRows
) {
  return mapReportPeriods(totals, tilePeriodNames, (period) =>
    mapCopyActivityTiles(config, period, getTopFormRow(formRows[period.key]))
  )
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
 * @param { Partial<Record<FunctionalAreaMetricName, FunctionalAreaTotalMetric>> | undefined } period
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
 * @param {PeriodCounts} period
 * @returns {PeriodCounts}
 */
export function withTopFormCount(config, period) {
  if (!period) {
    return period
  }

  const metric = /** @type { FunctionalAreaTotalMetric | undefined } */ (
    period[config.metricName]
  )
  const topFormCount = Math.max(
    0,
    ...Object.values(metric?.countsPerForm ?? {})
  )

  return {
    ...period,
    [config.topFormMetricName]: { count: topFormCount }
  }
}

/**
 * @param {CopyActivityConfig} config
 * @param {ReportPeriod} period
 * @param {CopyActivityFormRow} [topFormRow] - the form copied from most often in the period
 */
export function mapCopyActivityTiles(config, period, topFormRow) {
  const view = mapFunctionalAreaTiles(
    {
      ...period,
      currPeriod: withTopFormCount(config, period.currPeriod),
      prevPeriod: withTopFormCount(config, period.prevPeriod)
    },
    config.subtitle,
    [
      { metricName: config.metricName, title: config.title },
      { metricName: config.topFormMetricName, title: config.topFormTitle }
    ]
  )

  view.tiles[config.topFormMetricName].topForm = topFormRow
    ? { name: topFormRow.formName, organisation: topFormRow.organisation }
    : undefined

  return view
}

/**
 * @import { FormOverviewMetric, FunctionalAreaMetricName, FunctionalAreaTotalMetric, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 * @import { ByReportPeriod, FormTilesView, PeriodCounts, ReportPeriod, TilePeriodNames } from '~/src/models/admin/metrics-types.js'
 */
