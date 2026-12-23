import { FormStatus, isConditionWrapperV2 } from '@defra/forms-model'

import { buildErrorList } from '~/src/common/helpers/build-error-details.js'
import * as render from '~/src/common/nunjucks/render.js'
import { findConditionReferences } from '~/src/lib/condition-references.js'
import {
  baseModelFields,
  getFormSpecificNavigation
} from '~/src/models/forms/editor-v2/common.js'
import { toPresentationHtmlV2 } from '~/src/models/forms/editor-v2/condition-helpers.js'
import { isJoinedCondition } from '~/src/models/forms/editor-v2/conditions-join-helper.js'
import { buildPreviewUrl } from '~/src/models/forms/editor-v2/preview-helpers.js'
import { formOverviewPath } from '~/src/models/links.js'

/**
 * @param {string} slug
 * @param {FormDefinition} definition
 */
export function buildConditionsTable(slug, definition) {
  const { conditions } = definition
  const editBaseUrl = `/library/${slug}/editor-v2/condition/`
  const editJoinBaseUrl = `/library/${slug}/editor-v2/conditions-join/`

  /** @todo remove this filter when V1 is deprecated */
  const v2Conditions = conditions
    .filter(isConditionWrapperV2)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))

  return {
    firstCellIsHeader: false,
    classes: 'app-conditions-table',
    head: [{ text: 'Condition' }, { text: 'Used in' }, { text: 'Actions' }],
    rows: v2Conditions.map((condition) => {
      const refs = findConditionReferences(definition, condition.id)
      const seen = new Set()
      for (const ref of [...refs.pages, ...refs.paymentFields]) {
        seen.add(ref.pageNumber)
      }
      const pagesUsedIn = Array.from(seen)
        .sort((a, b) => a - b)
        .map((number) => `Page ${number}`)
        .join(', ')

      // Email actions sit on their own line beneath any pages, so it is clear
      // the condition drives where submissions are sent as well as page routing
      const usedIn = [
        pagesUsedIn,
        refs.outputs.length ? 'Email actions' : ''
      ].filter(Boolean)

      const linkClasses = 'govuk-link govuk-link--no-visited-state'

      const isJoined = isJoinedCondition(condition)

      const editUrl = isJoined ? editJoinBaseUrl : editBaseUrl
      const editLink = `<a class="${linkClasses}" href="${editUrl}${condition.id}">Edit</a>`
      const deleteLink = `<a class="${linkClasses}" href="${editBaseUrl}${condition.id}/delete">Delete</a>`

      return [
        {
          html: render.string(
            '<span class="govuk-!-font-weight-bold">{{ displayName }}</span><p>{{ presentationHtml | safe }}</p>',
            {
              context: {
                displayName: condition.displayName,
                presentationHtml: toPresentationHtmlV2(condition, definition)
              }
            }
          )
        },
        {
          html: usedIn.join('<br>'),
          classes: 'govuk-!-width-one-quarter'
        },
        {
          html: `<div class="app-table-actions">${editLink}&nbsp;<span class="app-vertical-divider">|</span>&nbsp;${deleteLink}</div>`
        }
      ]
    })
  }
}

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 * @param {ValidationFailure<any>} [validation]
 * @param {string[]} [notification]
 */
export function conditionsViewModel(
  metadata,
  definition,
  validation,
  notification
) {
  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Editor'
  )
  const previewBaseUrl = buildPreviewUrl(metadata.slug, FormStatus.Draft)
  const pageHeading = 'Manage conditions'
  const pageCaption = metadata.title
  const pageTitle = `${pageHeading} - ${pageCaption}`
  const errorList = buildErrorList(validation?.formErrors)

  return {
    ...baseModelFields(metadata.slug, pageTitle, pageHeading),
    formSlug: metadata.slug,
    previewBaseUrl,
    cardTitle: 'All conditions',
    navigation,
    pageCaption: {
      text: pageCaption
    },
    errorList,
    notification,
    summaryTable: buildConditionsTable(metadata.slug, definition)
  }
}

/**
 * @import { FormMetadata, FormDefinition } from '@defra/forms-model'
 * @import { ValidationFailure } from '~/src/common/helpers/types.js'
 */
