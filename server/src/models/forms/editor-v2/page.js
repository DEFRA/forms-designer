import { buildErrorList } from '~/src/common/helpers/build-error-details.js'
import * as render from '~/src/common/nunjucks/render.js'
import {
  SAVE_AND_CONTINUE,
  baseModelFields,
  getFormSpecificNavigation
} from '~/src/models/forms/editor-v2/common.js'
import { extractPageData } from '~/src/models/forms/editor-v2/pages-helper.js'
import { editorv2Path, formOverviewPath } from '~/src/models/links.js'

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} formDefinition
 * @param {Partial<FormEditor>} [editor]
 * @param {ValidationFailure<FormEditor>} [validation]
 */
export function pageViewModel(metadata, formDefinition, editor, validation) {
  const formTitle = metadata.title
  const pageHeading = 'What kind of page do you need?'
  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    formDefinition,
    'Editor'
  )
  const { formValues, formErrors } = validation ?? {}

  const fieldName = 'pageType'

  return {
    ...baseModelFields(
      metadata.slug,
      `${pageHeading} - ${formTitle}`,
      'Add page',
      formTitle
    ),
    navigation,
    pageClasses:
      'govuk-grid-column-full govuk-grid-column-one-half-from-desktop',
    errorList: buildErrorList(formErrors),
    formErrors: validation?.formErrors,
    formValues: validation?.formValues,
    field: {
      id: fieldName,
      name: fieldName,
      idPrefix: fieldName,
      fieldset: {
        legend: {
          text: pageHeading,
          isPageHeading: false,
          classes: 'govuk-fieldset__legend--l'
        }
      },
      value: formValues?.pageType ?? editor?.pageType,
      items: [
        {
          value: 'question',
          text: 'Question page',
          hint: {
            text: 'A page to hold one or more related questions'
          }
        },
        {
          value: 'guidance',
          text: 'Guidance page',
          hint: {
            text: 'If you need to add guidance without asking a question'
          }
        }
      ],
      errorMessage: formErrors?.pageType
        ? {
            text: formErrors.pageType.text
          }
        : undefined
    },
    buttonText: SAVE_AND_CONTINUE
  }
}

/**
 * Gets the next available copy title for a page based on its original title and existing copies.
 * @param {string} pageTitle
 * @param {FormDefinition} definition
 * @returns {string}
 */
export function getNextCopyTitle(pageTitle, definition) {
  const pageTitles = definition.pages.map((p) => p.title)
  const existingCopies = pageTitles
    .filter((title) => title.startsWith(`${pageTitle} (copy`))
    .map((title) => /\(copy(\d*)\)$/.exec(title))
    .filter((match) => match !== null)
    // "(copy)" counts as copy 0, "(copyN)" as copy N
    .map((match) => (match[1] ? Number.parseInt(match[1], 10) : 0))
  if (existingCopies.length === 0) {
    return `${pageTitle} (copy)`
  }
  const nextCopyNumber = Math.max(...existingCopies) + 1
  return `${pageTitle} (copy${nextCopyNumber})`
}

/**
 * Model to represent confirmation page dialog,
 * for confirming if the user wants to copy a page.
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 * @param {string} pageId
 */
export function copyPageConfirmationPageViewModel(
  metadata,
  definition,
  pageId
) {
  const backOrCancelUrl = editorv2Path(
    metadata.slug,
    `page/${pageId}/questions`
  )
  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Editor'
  )

  const { pageIdx, page, components } = extractPageData(definition, pageId)
  const pageNum = pageIdx + 1
  const pageTitle = page.title ? page.title : components[0]?.title
  const questionCount = components.length
  const copyTitle = getNextCopyTitle(pageTitle, definition)

  return {
    navigation,
    backLink: {
      href: backOrCancelUrl,
      text: 'Back to page'
    },
    useNewMasthead: true,
    pageHeading: {
      text: `Edit page ${pageNum}`
    },
    pageCaption: {
      text: definition.name
    },
    bodyHeadingText: `Are you sure you want to copy Page ${pageNum}, "${pageTitle}"?`,
    bodyText: `${render.string(
      '<p class="govuk-body">A copy will be added after this page and named "{{ copyTitle }}".</p>',
      { context: { copyTitle } }
    )}
      <p class="govuk-body">Rename the copy so it is clear what the page is for.</p>
      <p class="govuk-body">This page has ${questionCount} ${questionCount === 1 ? 'question' : 'questions'}.</p>
      <p class="govuk-body">Page conditions will not be copied.</p>
      <p class="govuk-body">&nbsp;</p>`,
    customPayload: [{ key: 'copyTitle', value: copyTitle }],
    buttons: [
      {
        text: 'Copy page',
        classes: 'govuk-button--warning'
      },
      {
        href: backOrCancelUrl,
        text: 'Cancel',
        classes: 'govuk-button--secondary'
      }
    ]
  }
}

/**
 * @import { FormMetadata, FormEditor, FormDefinition } from '@defra/forms-model'
 * @import { ValidationFailure } from '~/src/common/helpers/types.js'
 */
