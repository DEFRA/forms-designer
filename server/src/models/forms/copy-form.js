import { buildErrorList } from '~/src/common/helpers/build-error-details.js'
import { formOverviewBackLink } from '~/src/models/links.js'

/**
 * @param {FormMetadata} metadata
 * @param {ValidationFailure<FormMetadataInput>} [validation]
 */
export function copyFormViewModel(metadata, validation) {
  const pageTitle = 'Make a copy of this form'
  const { formValues, formErrors } = validation ?? {}

  return {
    backLink: formOverviewBackLink(metadata.slug),
    pageTitle,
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
 * @import { FormMetadata, FormMetadataInput } from '@defra/forms-model'
 * @import { ValidationFailure } from '~/src/common/helpers/types.js'
 */
