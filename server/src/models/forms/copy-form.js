import { buildErrorList } from '~/src/common/helpers/build-error-details.js'
import { getFormSpecificNavigation } from '~/src/models/forms/editor-v2/common.js'
import { formOverviewBackLink, formOverviewPath } from '~/src/models/links.js'

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 * @param {ValidationFailure<FormMetadataInput>} [validation]
 */
export function copyFormViewModel(metadata, definition, validation) {
  const pageTitle = 'Make a copy of this form'
  const { formValues, formErrors } = validation ?? {}

  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Overview'
  )

  return {
    backLink: formOverviewBackLink(metadata.slug),
    pageTitle,
    navigation,
    heading: pageTitle,
    caption: metadata.title,
    errorList: buildErrorList(formErrors, ['title']),
    formErrors: validation?.formErrors,
    formValues: validation?.formValues,
    field: {
      id: 'title',
      name: 'title',
      label: {
        text: 'Name of the new form'
      },
      value: formValues?.title ?? `${metadata.title} (copy)`,
      autocapitalize: true,
      autocomplete: 'off',
      spellcheck: true
    },
    buttonText: 'Make a copy',
    cancelText: 'Cancel'
  }
}

/**
 * @import { FormDefinition, FormMetadata, FormMetadataInput } from '@defra/forms-model'
 * @import { ValidationFailure } from '~/src/common/helpers/types.js'
 */
