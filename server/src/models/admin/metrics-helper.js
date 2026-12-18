import { FormMetricName, FormStatus } from '@defra/forms-model'
import { format, startOfDay, subDays } from 'date-fns'

import { formatNumber } from '~/src/common/nunjucks/filters/format-number.js'
import {
  ALL_TIME_TEXT,
  FORMS_FIRST_PUBLISHED_TITLE,
  FORMS_IN_DRAFT_TITLE,
  FORMS_REPUBLISHED_TITLE,
  FORM_SUBMISSIONS_TITLE,
  FULL_DATE_MASK,
  LAST_30_DAYS_TEXT,
  LAST_7_DAYS_TEXT,
  NEW_FORMS_CREATED_TITLE,
  SEVEN_DAYS,
  THIRTY_DAYS,
  TIME_TO_PUBLISH_TITLE
} from '~/src/models/admin/metrics-constants.js'
import { MetricsTileConfig } from '~/src/models/admin/metrics-tile-config.js'

export const HALF_WIDTH_TILE_CLASSES = 'govuk-grid-column-one-half'

const formStructureMetricNames =
  /** @type {Partial<Record<string, string>>} */ ({
    pages: 'Pages per form',
    questions: 'Questions per form',
    sections: 'Sections per form',
    conditions: 'Conditions per form',
    questionTypes: 'Question types per form'
  })

/**
 * @param {string} changeSymbol - '+' or '-' or ''
 * @param {number} changeValue
 * @param {number} changePercentage
 * @param {string} periodPhrase
 */
export function buildAriaLabel(
  changeSymbol,
  changeValue,
  changePercentage,
  periodPhrase
) {
  let directionPhrase = ''
  if (changeSymbol === '+') {
    directionPhrase = `an increase of ${formatNumber(Math.abs(changeValue))} (${changeSymbol}${changePercentage}%)`
  } else if (changeSymbol === '-') {
    directionPhrase = `a decrease of ${formatNumber(Math.abs(changeValue))} (${changePercentage}%)`
  } else {
    directionPhrase = 'no change'
  }
  return `There has been ${directionPhrase} compared to the ${periodPhrase}`
}

/**
 * @param {{ changeSymbol: string, changeValue: number }} counts
 */
export function buildChangePhrase(counts) {
  if (counts.changeSymbol === '+') {
    return `${counts.changeValue} more`
  } else if (counts.changeSymbol === '-') {
    return `${Math.abs(counts.changeValue)} fewer`
  } else {
    return 'No difference in'
  }
}

/**
 * @param {[string, number][]} questionTypes
 * @param {Map<string, number>} forms
 * @param {number} totalForms
 */
export function mapQuestionTypes(questionTypes, forms, totalForms) {
  return questionTypes.map((qt) => {
    const numForms = forms.get(qt[0]) ?? 0
    return /** @type {ComponentUsageQuestionType} */ ({
      questionTypeName: qt[0],
      totalUsage: qt[1],
      formsUsing: numForms,
      percentage: `${((numForms / totalForms) * 100).toFixed(1)}%`
    })
  })
}

/**
 * @param {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} metrics
 * @param {FormStatus} formStatus
 */
export function componentUsageQuestionTypes(metrics, formStatus) {
  // Compute counts of each question type
  const filtered = metrics.overview.filter((ov) => ov.formStatus === formStatus)
  const totalForms = filtered.length
  const questionTypes = /** @type {Map<string, number>} */ (new Map())
  const formsUsing = /** @type {Map<string, number>} */ (new Map())
  for (const metric of filtered) {
    const typedEntries = /** @type {[string, number][]} */ (
      Object.entries(metric.featureMetrics.questionTypes)
    )
    for (const [questionType, count] of typedEntries) {
      const currenTypesCount = questionTypes.get(questionType) ?? 0
      questionTypes.set(questionType, currenTypesCount + count)
      const currenFormsCount = formsUsing.get(questionType) ?? 0
      formsUsing.set(questionType, currenFormsCount + 1)
    }
  }
  // Sort results in reverse order of counts
  const questionTypesSorted = new Map(
    [...questionTypes.entries()].sort(
      ([_aKey, aVal], [_bKey, bVal]) => bVal - aVal
    )
  )

  return mapQuestionTypes(
    Array.from(questionTypesSorted),
    formsUsing,
    totalForms
  )
}

/**
 * @param {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} metrics
 * @param {FormStatus} formStatus
 */
export function componentUsageFeatures(metrics, formStatus) {
  // Compute counts of each feature type
  const filtered = metrics.overview.filter((ov) => ov.formStatus === formStatus)
  const totalForms = filtered.length
  const formsUsing = /** @type {Map<string, number>} */ (new Map())
  for (const metric of filtered) {
    const typedEntries = /** @type {[string, number][]} */ (
      Object.entries(metric.featureMetrics.features)
    )
    for (const [featureName] of typedEntries) {
      const currenFormsCount = formsUsing.get(featureName) ?? 0
      formsUsing.set(featureName, currenFormsCount + 1)
    }
  }
  // Sort results in reverse order of counts
  return [...formsUsing.entries()]
    .sort(([_aKey, aVal], [_bKey, bVal]) => bVal - aVal)
    .map(
      (f) =>
        /** @type {ComponentUsageFeature} */ ({
          featureName: f[0],
          formsUsing: f[1],
          percentage: `${((f[1] / totalForms) * 100).toFixed(1)}%`
        })
    )
}

/**
 * @param {{ overview: FormOverviewMetric[], totals: FormTotalsMetric }} metrics
 * @param {FormStatus} formStatus
 */
export function componentUsageFormStructures(metrics, formStatus) {
  // Compute min/max/avg of each feature type
  const filtered = metrics.overview.filter((ov) => ov.formStatus === formStatus)
  const totalForms = filtered.length
  const structureStats =
    /** @type {Map<string, { min: number, max: number, total: number, avg: number }>} */ (
      new Map()
    )
  for (const metric of filtered) {
    const typedEntries = /** @type {[string, number][]} */ (
      Object.entries(metric.featureMetrics.formStructure)
    )
    for (const [metricName, count] of typedEntries) {
      const statsSoFar = structureStats.get(metricName) ?? {
        min: 9999,
        max: 0,
        total: 0
      }
      const newStats = {
        min: Math.min(count, statsSoFar.min),
        max: Math.max(count, statsSoFar.max),
        total: statsSoFar.total + count,
        avg: (statsSoFar.total + count) / totalForms
      }
      structureStats.set(metricName, newStats)
    }
  }

  return Array.from(structureStats).map(
    (f) =>
      /** @type {ComponentUsageFormStructure} */ ({
        metricName: formStructureMetricNames[f[0]] ?? 'Unknown',
        average: f[1].avg.toFixed(1),
        minimum: f[1].min,
        maximum: f[1].max
      })
  )
}

/**
 * @param {FormOverviewMetric[]} metrics
 * @returns {TableRowMetric[]}
 */
export function mapOverviewMetrics(metrics) {
  return metrics.map(
    (metric) =>
      /** @type {TableRowMetric} */ ({
        ...metric.summaryMetrics,
        formName: /** @type {string} */ (metric.summaryMetrics.name),
        features: Array.isArray(metric.summaryMetrics.features)
          ? metric.summaryMetrics.features.join(', ')
          : '',
        submissions: metric.submissionsCount,
        daysToPublish:
          metric.formStatus === FormStatus.Live
            ? /** @type {number} */ (metric.summaryMetrics.daysToPublish)
            : '-',
        republished:
          metric.formStatus === FormStatus.Live
            ? /** @type {number} */ (metric.summaryMetrics.republished)
            : '-'
      })
  )
}

/**
 * @param {number} currCount
 * @param {number} prevCount
 * @returns {number}
 */
export function calcChangePercentage(currCount, prevCount) {
  if (currCount === 0 && prevCount === 0) {
    return 0
  }
  if (prevCount === 0) {
    return 100
  }
  return oneDecimalPlace(((currCount - prevCount) / prevCount) * 100)
}

/**
 * @param {number} num
 */
export function oneDecimalPlace(num) {
  return Number.parseFloat(num.toFixed(1))
}

/**
 * Pluralises a noun unless the count is exactly 1. Nouns ending in a consonant followed
 * by 'y' take 'ies', e.g. 'copy' becomes 'copies', but 'day' becomes 'days'
 * @param {string} noun
 * @param {number} count
 * @returns {string}
 */
export function pluraliseNoun(noun, count) {
  if (!noun || count === 1) {
    return noun
  }

  if (/[^aeiou]y$/i.test(noun)) {
    return `${noun.slice(0, -1)}ies`
  }

  return `${noun}s`
}

/**
 * @param { Partial<Record<FormMetricName | FunctionalAreaMetricName, { count?: number }>> | undefined } currPeriod
 * @param { Partial<Record<FormMetricName | FunctionalAreaMetricName, { count?: number }>> | undefined } prevPeriod
 * @param { FormMetricName | FunctionalAreaMetricName } metricName
 * @param {PeriodName} periodNames
 * @param { string | undefined } language
 * @param { { units?: string, invertColours?: boolean } | undefined } options
 */
export function collateSpecificTileCounts(
  currPeriod,
  prevPeriod,
  metricName,
  periodNames,
  language,
  options
) {
  const currPeriodCount =
    currPeriod && metricName in currPeriod
      ? (currPeriod[metricName]?.count ?? 0)
      : 0
  const prevPeriodCount =
    prevPeriod && metricName in prevPeriod
      ? (prevPeriod[metricName]?.count ?? 0)
      : 0

  const notEqualSymbol = currPeriodCount > prevPeriodCount ? '+' : '-'
  const counts =
    /** @type {{ count: number, changeSymbol: string, changeValue: number, changePercentage: number, units?: string }} */ ({
      count: oneDecimalPlace(currPeriodCount),
      changeSymbol: currPeriodCount === prevPeriodCount ? '' : notEqualSymbol,
      changeValue: oneDecimalPlace(currPeriodCount - prevPeriodCount),
      changePercentage: calcChangePercentage(currPeriodCount, prevPeriodCount),
      invertDirectionColours: options?.invertColours ?? false
    })
  if (options?.units) {
    counts.units = options.units
  }

  const changePhrase = buildChangePhrase(counts)

  const { noun, verb, drillDown } = MetricsTileConfig[metricName]

  const nounCombined = pluraliseNoun(noun, counts.changeValue)

  const languageParam = language ? `/${language}` : ''

  return {
    ...counts,
    ariaLabel: buildAriaLabel(
      counts.changeSymbol,
      counts.changeValue,
      counts.changePercentage,
      periodNames.ariaPeriodName
    ),
    strapline: `${changePhrase} ${nounCombined} ${verb} than ${periodNames.straplinePeriodName}`,
    drillDown: {
      enabled: drillDown.enabled,
      url: drillDown.enabled
        ? `/admin/form-metrics/drilldown/${periodNames.slug}/${metricName}${languageParam}`
        : ''
    },
    classes: ''
  }
}

/**
 * @param {string} title
 * @param { FormMetricName | FunctionalAreaMetricName } metricName
 * @param {{ currPeriod: Partial<Record<FormMetricName | FunctionalAreaMetricName, { count?: number }>> | undefined, prevPeriod: Partial<Record<FormMetricName | FunctionalAreaMetricName, { count?: number }>> | undefined, periodNames: PeriodName, language: string | undefined, classes?: string }} commonParams
 * @param {{ units?: string, invertColours?: boolean }} [options]
 */
export function createTile(title, metricName, commonParams, options) {
  return /** @type {MetricsTile} */ ({
    title,
    ...collateSpecificTileCounts(
      commonParams.currPeriod,
      commonParams.prevPeriod,
      metricName,
      commonParams.periodNames,
      commonParams.language,
      options
    ),
    ...(commonParams.classes ? { classes: commonParams.classes } : {}),
    tooltip: { ...MetricsTileConfig[metricName].tooltip }
  })
}

/**
 * Tiles shown on the form activity tab, in display order
 * @type {TileDefinition[]}
 */
const OVERVIEW_TILES = [
  {
    metricName: FormMetricName.NewFormsCreated,
    title: NEW_FORMS_CREATED_TITLE
  },
  {
    metricName: FormMetricName.FormsFirstPublished,
    title: FORMS_FIRST_PUBLISHED_TITLE
  },
  {
    metricName: FormMetricName.FormsRePublished,
    title: FORMS_REPUBLISHED_TITLE
  },
  { metricName: FormMetricName.Submissions, title: FORM_SUBMISSIONS_TITLE },
  { metricName: FormMetricName.FormsInDraft, title: FORMS_IN_DRAFT_TITLE },
  {
    metricName: FormMetricName.TimeToPublish,
    title: TIME_TO_PUBLISH_TITLE,
    options: { units: 'days' }
  }
]

/**
 * Creates a tile for each definition, keyed by metric name
 * @param {TileDefinition[]} tileDefinitions
 * @param {Parameters<typeof createTile>[2]} commonParams
 * @returns {Partial<Record<FormMetricName | FunctionalAreaMetricName, MetricsTile>>}
 */
export function createTiles(tileDefinitions, commonParams) {
  return Object.fromEntries(
    tileDefinitions.map(({ metricName, title, options }) => [
      metricName,
      createTile(title, metricName, commonParams, options)
    ])
  )
}

/**
 * Creates the view of a report period: its dates, title and tiles
 * @param {ReportPeriod} period
 * @param { string | undefined } subtitle
 * @param {Partial<Record<FormMetricName | FunctionalAreaMetricName, MetricsTile>>} tiles
 */
export function createTilesView(period, subtitle, tiles) {
  return /** @type {FormTilesView} */ ({
    fromDate: formatDateOrUndefined(period.dateRange.fromDate),
    toDate: formatDateOrUndefined(period.dateRange.toDate),
    title: period.title,
    subtitle,
    tiles
  })
}

/**
 * Splits the totals into report periods (last 7 days, last 30 days and all time), and maps each one
 * @template R
 * @param {FormTotalsMetric | FunctionalAreaTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 * @param {(period: ReportPeriod) => R} mapPeriod
 * @returns {ByReportPeriod<R>}
 */
export function mapReportPeriods(totals, tilePeriodNames, mapPeriod) {
  const reportMorning = startOfDay(totals.updatedAt)

  return {
    last7Days: mapPeriod({
      key: 'last7Days',
      title: LAST_7_DAYS_TEXT,
      dateRange: {
        fromDate: subDays(reportMorning, SEVEN_DAYS),
        toDate: reportMorning
      },
      currPeriod: totals.last7Days,
      prevPeriod: totals.prev7Days,
      periodNames: tilePeriodNames.last7Days
    }),
    last30Days: mapPeriod({
      key: 'last30Days',
      title: LAST_30_DAYS_TEXT,
      dateRange: {
        fromDate: subDays(reportMorning, THIRTY_DAYS),
        toDate: reportMorning
      },
      currPeriod: totals.last30Days,
      prevPeriod: totals.prev30Days,
      periodNames: tilePeriodNames.last30Days
    }),
    allTime: mapPeriod({
      key: 'allTime',
      title: ALL_TIME_TEXT,
      dateRange: { fromDate: totals.earliestDate, toDate: reportMorning },
      currPeriod: totals.allTime,
      prevPeriod: totals.prevYear,
      periodNames: tilePeriodNames.allTime
    })
  }
}

/**
 * @param {ReportPeriod} period
 * @param { string | undefined } language
 */
export function mapOverviewTiles(period, language) {
  return createTilesView(
    period,
    undefined,
    createTiles(OVERVIEW_TILES, {
      currPeriod: period.currPeriod,
      prevPeriod: period.prevPeriod,
      periodNames: period.periodNames,
      language
    })
  )
}

/**
 * @param {FormTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 * @param { string | undefined } language
 * @returns {ByReportPeriod<FormTilesView>}
 */
export function mapTotalMetrics(totals, tilePeriodNames, language) {
  return mapReportPeriods(totals, tilePeriodNames, (period) =>
    mapOverviewTiles(period, language)
  )
}

/**
 * Maps a report period of a functional area (e.g. sign-in) to half-width tiles
 * @param {ReportPeriod} period
 * @param { string | undefined } subtitle
 * @param {TileDefinition[]} tileDefinitions
 */
export function mapFunctionalAreaTiles(period, subtitle, tileDefinitions) {
  return createTilesView(
    period,
    subtitle,
    createTiles(tileDefinitions, {
      currPeriod: period.currPeriod,
      prevPeriod: period.prevPeriod,
      periodNames: period.periodNames,
      classes: HALF_WIDTH_TILE_CLASSES,
      language: undefined
    })
  )
}

/**
 * Maps every report period of a functional area (e.g. sign-in) to half-width tiles
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 * @param { string | undefined } subtitle
 * @param {TileDefinition[]} tileDefinitions
 * @returns {ByReportPeriod<FormTilesView>}
 */
export function mapFunctionalAreaMetrics(
  totals,
  tilePeriodNames,
  subtitle,
  tileDefinitions
) {
  return mapReportPeriods(totals, tilePeriodNames, (period) =>
    mapFunctionalAreaTiles(period, subtitle, tileDefinitions)
  )
}

/**
 * @param { Date | undefined } inDate
 * @returns { string | undefined }
 */
export function formatDateOrUndefined(inDate) {
  return inDate ? format(inDate, FULL_DATE_MASK) : undefined
}

/**
 * @import { FormOverviewMetric, FormTotalsMetric, FunctionalAreaMetricName, FunctionalAreaTotalsMetric } from '@defra/forms-model'
 * @import { ByReportPeriod, ComponentUsageFeature, ComponentUsageFormStructure, ComponentUsageQuestionType, FormTilesView, MetricsTile, PeriodName, ReportPeriod, TileDefinition, TilePeriodNames, TableRowMetric } from '~/src/models/admin/metrics-types.js'
 */
