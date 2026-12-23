import {
  ComponentType,
  ControllerType,
  FormStatus,
  hasComponents,
  hasComponentsEvenIfNoNext,
  isEndPage as isAnEndPage,
  isFormType,
  isPaymentPage,
  isSummaryPage
} from '@defra/forms-model'

import { formatCurrency } from '~/src/common/nunjucks/filters/format-currency.js'
import * as render from '~/src/common/nunjucks/render.js'
import config from '~/src/config.js'
import {
  getFormSpecificNavigation,
  getSectionForPage
} from '~/src/models/forms/editor-v2/common.js'
import { getPageConditionDetails } from '~/src/models/forms/editor-v2/condition-helpers.js'
import { getPaymentDisplayAmount } from '~/src/models/forms/editor-v2/payment-conditional-amounts.js'
import {
  buildPreviewUrl,
  getPaymentInfo
} from '~/src/models/forms/editor-v2/preview-helpers.js'
import {
  editorv2Path,
  formOverviewBackLink,
  formOverviewPath
} from '~/src/models/links.js'

const BUTTON_SECONDARY_CLASS = 'govuk-button--secondary'

/**
 * @param {Page} page
 */
export function isGuidancePage(page) {
  const components = hasComponents(page) ? page.components : []
  return (
    components.length === 1 && components[0].type === ComponentType.Markdown
  )
}

/**
 * @param {Page} page
 * @param {boolean} isSummary
 * @param {string} editBaseUrl
 */
export function determineEditUrl(page, isSummary, editBaseUrl) {
  if (isSummary) {
    return `${editBaseUrl}${page.id}/check-answers-settings`
  }

  if (isGuidancePage(page)) {
    const components = hasComponents(page) ? page.components : []
    return `${editBaseUrl}${page.id}/guidance/${components[0].id}`
  }

  return `${editBaseUrl}${page.id}/questions`
}

/**
 * @param {ComponentDef} component
 * @param {number} idx
 * @returns {GovukSummaryListRow}
 */
export function mapQuestion(component, idx) {
  return {
    key: {
      text: `Question ${idx + 1}`
    },
    value: {
      text:
        component.options?.required === false
          ? `${component.title} (optional)`
          : component.title
    }
  }
}

/**
 * @param {ConditionDetails} conditionDetails
 * @returns {GovukSummaryListRow}
 */
export function mapCondition(conditionDetails) {
  return {
    key: {
      text: 'Page shown when'
    },
    value: {
      html: render.string(
        `<ul class="govuk-list">
        <li class="govuk-!-margin-bottom-2" style="display: flex; align-items: flex-start;">
          <span class="govuk-checkboxes__tick green-tick">✓</span>
          <div>
            <span class="govuk-!-font-weight-bold">{{ displayName }}</span>
            <div class="govuk-!-margin-left-3 govuk-!-margin-top-1 with-ellipsis">{{ presentationString }}</div>
          </div>
        </li>
      </ul>`,
        {
          context: {
            displayName: conditionDetails.pageConditionDetails?.displayName,
            presentationString: conditionDetails.pageConditionPresentationString
          }
        }
      )
    }
  }
}

/**
 * @param {MarkdownComponent} component
 * @param {boolean} isSummary
 * @returns {GovukSummaryListRow}
 */
export function mapMarkdown(component, isSummary) {
  return {
    key: {
      text: isSummary ? 'Declaration' : 'Guidance'
    },
    value: {
      html: render.string(
        '<pre class="break-on-newlines"><p class="govuk-body">{{ content }}</p></pre>',
        { context: { content: component.content } }
      ),
      classes: 'with-ellipsis'
    }
  }
}

/**
 * @param {PaymentFieldComponent} component
 * @returns {string}
 */
function formatPaymentTotal(component) {
  return formatCurrency(getPaymentDisplayAmount(component))
}

/**
 * @param {FormDefinition} definition
 * @param {Page} page
 */
export function mapQuestionRows(definition, page) {
  const components = hasComponentsEvenIfNoNext(page) ? page.components : []

  const conditionDetails = getPageConditionDetails(
    definition,
    /** @type {string} */ (page.id)
  )

  const isPayment = isPaymentPage(page)
  if (isPayment) {
    const paymentComponent = /** @type {PaymentFieldComponent} */ (
      components.find((comp) => comp.type === ComponentType.PaymentField)
    )
    return [
      {
        key: { text: 'Payment for' },
        value: { text: paymentComponent.options.description }
      },
      {
        key: { text: 'Total amount' },
        value: { text: formatPaymentTotal(paymentComponent) }
      }
    ]
  }

  const isSummary = isSummaryPage(page)

  const rows = components.map((comp, idx) =>
    comp.type === ComponentType.Markdown
      ? mapMarkdown(comp, isSummary)
      : mapQuestion(comp, idx)
  )

  if (
    components.length === 1 &&
    components[0].type !== ComponentType.Markdown
  ) {
    // Hide question if only one per page, and not a markdown (summary or guidance page)
    rows.shift()
  }

  if (conditionDetails.pageCondition) {
    rows.push(mapCondition(conditionDetails))
  }

  if (page.controller === ControllerType.Repeat) {
    rows.push({
      key: { text: 'People can answer' },
      value: { text: 'More than once' }
    })
  }

  return rows
}

/**
 * @param {Page} page
 * @returns {string}
 */
export function mapTitle(page) {
  if (isSummaryPage(page)) {
    return 'Check your answers'
  }
  if (isPaymentPage(page)) {
    return 'Payment'
  }
  if (page.title === '') {
    return hasComponents(page) ? page.components[0].title : ''
  }
  return page.title
}

/**
 * @param {string} slug
 * @param {FormDefinition} definition
 * @param { string[] | undefined } filterOptions
 */
export function mapPageData(slug, definition, filterOptions) {
  if (!definition.pages.length) {
    return definition
  }

  const editBaseUrl = `/library/${slug}/editor-v2/page/`

  return {
    ...definition,
    pages: definition.pages
      .filter(
        (p) =>
          !filterOptions?.length ||
          filterOptions.includes(p.condition ?? 'unknown') ||
          isAnEndPage(p)
      )
      .map((page, originalIndex) => ({ page, originalIndex }))
      .sort((a, b) => {
        const rankDiff = pageDisplayRank(a.page) - pageDisplayRank(b.page)
        return rankDiff !== 0 ? rankDiff : a.originalIndex - b.originalIndex
      })
      .map(({ page }) => page)
      .map((page) => {
        const isEndPage = isAnEndPage(page)
        const isSummary = isSummaryPage(page)
        const isExitPage = page.controller === ControllerType.Terminal
        const pageNum = definition.pages.findIndex((p) => p.id === page.id) + 1
        const sectionInfo = getSectionForPage(definition, page, slug)

        return {
          ...page,
          title: mapTitle(page),
          pageNum,
          questionRows: mapQuestionRows(definition, hideFirstGuidance(page)),
          isEndPage,
          isExitPage,
          editUrl: determineEditUrl(page, isSummary, editBaseUrl),
          sectionInfo
        }
      })
  }
}

const DISPLAY_RANK_QUESTION = 0
const DISPLAY_RANK_SUMMARY = 1
const DISPLAY_RANK_PAYMENT = 2

/**
 * Display-order rank for the form overview listing. Mirrors the runtime flow:
 * Question pages → Check your answers (Summary) → Payment pages.
 * `pageNum` continues to come from the original definition.pages index so labels
 * are stable regardless of display order.
 * @param {Page} page
 */
function pageDisplayRank(page) {
  if (isSummaryPage(page)) {
    return DISPLAY_RANK_SUMMARY
  }
  if (isPaymentPage(page)) {
    return DISPLAY_RANK_PAYMENT
  }
  return DISPLAY_RANK_QUESTION
}

/**
 * Since the page setting of 'guidance' is shown at page level,
 * we don't want to list the guidance component as one of the page's questions
 * @param {Page} page
 */
export function hideFirstGuidance(page) {
  if (isSummaryPage(page)) {
    return page
  }

  const components = hasComponents(page) ? page.components : []

  // Don't hide a guidance component if it's the only component on the page
  if (
    components.length === 1 &&
    components[0].type === ComponentType.Markdown
  ) {
    return page
  }

  return {
    ...page,
    components: components.filter((c) => isFormType(c.type))
  }
}

/**
 * Build initial page actions
 * @param {string} slug
 */
function buildPageActions(slug) {
  return [
    {
      text: 'Add new page',
      href: editorv2Path(slug, 'page'),
      classes: 'govuk-button--inverse',
      attributes: /** @type {string | null} */ (null)
    }
  ]
}

/**
 * Build reorder action
 * @param {string} slug
 */
function buildReorderAction(slug) {
  return {
    text: 'Re-order pages',
    href: editorv2Path(slug, 'pages-reorder'),
    classes: BUTTON_SECONDARY_CLASS,
    attributes: null
  }
}

/**
 * Build the right side menu (advanced settings, manage conditions, upload/download)
 * @param {string} slug
 */
function buildRightSideMenu(slug) {
  const menuItems = []
  // Feature flag - includes in menu if enabled
  if (config.featureFlagAllowConditionalEmails) {
    menuItems.push({
      text: 'Advanced settings',
      href: editorv2Path(slug, 'advanced-settings')
    })
  }
  menuItems.push(
    {
      text: 'Manage conditions',
      href: editorv2Path(slug, 'conditions')
    },
    {
      text: 'Upload a form',
      href: editorv2Path(slug, 'upload')
    },
    {
      text: 'Download this form',
      href: `/library/${slug}/editor-v2/download`
    },
    {
      text: 'Welsh translation',
      href: editorv2Path(slug, 'welsh')
    }
  )

  return {
    id: 'pages-menu',
    alignMenu: 'right',
    button: {
      text: 'Tools',
      classes: BUTTON_SECONDARY_CLASS
    },
    items: menuItems
  }
}

/**
 * Build conditions filter (left panel)
 * @param {FormDefinition} definition
 * @param { string[] } filter
 */
export function buildConditionsFilter(definition, filter) {
  const conditions = definition.conditions.sort((condA, condB) =>
    condA.displayName.localeCompare(condB.displayName)
  )

  // Find all condition ids that are assigned to at least one page,
  // or referenced by a PaymentField's conditional amounts.
  const assignedConditionIds = new Set(
    definition.pages
      .filter(({ condition }) => condition !== undefined)
      .map((x) => x.condition)
      .filter(Boolean)
  )
  for (const page of definition.pages) {
    const components = hasComponents(page) ? page.components : []
    for (const component of components) {
      if (component.type !== ComponentType.PaymentField) {
        continue
      }
      const conditionalAmounts =
        /** @type {{ conditionalAmounts?: Array<{ condition: string }> }} */ (
          component.options
        ).conditionalAmounts ?? []
      for (const entry of conditionalAmounts) {
        assignedConditionIds.add(entry.condition)
      }
    }
  }

  return {
    show: conditions.length > 0,
    rightPanelClass: conditions.length
      ? 'govuk-grid-column-three-quarters'
      : 'govuk-grid-column-full',
    applied: filter.map(
      (condId) =>
        conditions.find((c) => 'id' in c && c.id === condId)?.displayName
    ),
    available: {
      name: 'conditionsFilter',
      classes: 'govuk-checkboxes--small',
      items: conditions
        .map((cond) => {
          const valueStr = 'id' in cond ? cond.id : cond.name
          return assignedConditionIds.has(valueStr)
            ? {
                text: cond.displayName,
                value: valueStr,
                checked: filter.includes(valueStr)
              }
            : undefined
        })
        .filter(Boolean)
    },
    notAvailable: conditions
      .map((cond) => {
        const valueStr = 'id' in cond ? cond.id : cond.name
        return !assignedConditionIds.has(valueStr)
          ? cond.displayName
          : undefined
      })
      .filter(Boolean)
  }
}

/**
 * Add conditional actions based on page count
 * @param {Array<any>} pageActions
 * @param {number} numOfNonEndPages
 * @param {string} slug
 * @param {string} previewBaseUrl
 */
function addConditionalActions(
  pageActions,
  numOfNonEndPages,
  slug,
  previewBaseUrl
) {
  if (numOfNonEndPages > 1) {
    pageActions.push(buildReorderAction(slug))
  }

  if (numOfNonEndPages > 0) {
    pageActions.push({
      text: 'Preview form',
      href: previewBaseUrl,
      classes: 'govuk-link govuk-link--inverse',
      attributes: 'target="_blank"'
    })
  }
}

/**
 * Build page headings and titles
 * @param {FormMetadata} metadata
 */
function buildPageHeadings(metadata) {
  const pageHeading = 'Add and edit pages'
  const pageCaption = metadata.title
  const pageTitle = `${pageHeading} - ${pageCaption}`

  return {
    pageHeading: { text: pageHeading },
    pageCaption: { text: pageCaption },
    pageTitle
  }
}

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 * @param { string[] } filter
 * @param {string[]} [notification]
 */
export function pagesViewModel(metadata, definition, filter, notification) {
  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Editor'
  )
  const previewBaseUrl = buildPreviewUrl(metadata.slug, FormStatus.Draft)

  const pageActions = buildPageActions(metadata.slug)
  const rightSideMenu = buildRightSideMenu(metadata.slug)
  const conditions = buildConditionsFilter(definition, filter)

  const numOfNonEndPages = definition.pages.filter(
    (x) => !isAnEndPage(x)
  ).length

  addConditionalActions(
    pageActions,
    numOfNonEndPages,
    metadata.slug,
    previewBaseUrl
  )

  const { pageHeading, pageCaption, pageTitle } = buildPageHeadings(metadata)
  const mappedData = mapPageData(metadata.slug, definition, filter)
  const paymentInfo = getPaymentInfo(definition, metadata.slug)

  // @ts-expect-error - dynamic property on page
  const standardPages = mappedData.pages.filter((page) => !page.isEndPage)
  // @ts-expect-error - dynamic property on page
  const endPages = mappedData.pages.filter((page) => page.isEndPage)

  const pageListModel = {
    standardPages,
    endPages,
    pageTitle,
    formSlug: metadata.slug,
    previewBaseUrl,
    navigation,
    pageHeading,
    pageCaption,
    pageActions,
    rightSideMenu,
    conditions,
    notification,
    paymentInfo
  }

  return {
    ...pageListModel,
    backLink: formOverviewBackLink(metadata.slug)
  }
}

/**
 * @import { ComponentDef, ConditionDetails, GovukSummaryListRow, MarkdownComponent, PaymentFieldComponent, FormMetadata, FormDefinition, Page } from '@defra/forms-model'
 */
