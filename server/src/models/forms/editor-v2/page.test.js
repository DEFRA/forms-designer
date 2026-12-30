import {
  buildDefinition as buildStubDefinition,
  buildQuestionPage,
  buildTextFieldComponent
} from '@defra/forms-model/stubs'

import { testFormDefinitionWithTwoPagesAndQuestions } from '~/src/__stubs__/form-definition.js'
import { testFormMetadata } from '~/src/__stubs__/form-metadata.js'
import {
  copyPageConfirmationPageViewModel,
  getNextCopyTitle,
  pageViewModel
} from '~/src/models/forms/editor-v2/page.js'

describe('page', () => {
  describe('pageViewModel', () => {
    it('should not include an error message if there isnt one', () => {
      const model = pageViewModel(
        testFormMetadata,
        testFormDefinitionWithTwoPagesAndQuestions
      )
      expect(model.field.errorMessage).toBeUndefined()
    })

    it('should include an error message if there is one', () => {
      const formValues = /** @type {FormEditor} */ ({ pageType: '' })
      const formErrors = /** @type {ErrorDetails} */ ({
        pageType: { text: 'Select a page type', href: '#' }
      })
      const model = pageViewModel(
        testFormMetadata,
        testFormDefinitionWithTwoPagesAndQuestions,
        { pageType: '' },
        { formValues, formErrors }
      )
      expect(model.field.errorMessage?.text).toBe('Select a page type')
    })
  })

  describe('copyPageConfirmationPageViewModel', () => {
    it('should build the confirmation model for a page with a title', () => {
      const model = copyPageConfirmationPageViewModel(
        testFormMetadata,
        testFormDefinitionWithTwoPagesAndQuestions,
        'p2'
      )
      const backUrl = '/library/my-form-slug/editor-v2/page/p2/questions'

      expect(model.backLink).toEqual({ href: backUrl, text: 'Back to page' })
      expect(model.pageHeading.text).toBe('Edit page 2')
      expect(model.pageCaption.text).toBe(
        testFormDefinitionWithTwoPagesAndQuestions.name
      )
      expect(model.bodyHeadingText).toBe(
        'Are you sure you want to copy Page 2, "Page two"?'
      )
      expect(model.bodyText).toContain('named "Page two (copy)"')
      expect(model.bodyText).toContain('This page has 2 questions.')
      expect(model.customPayload).toEqual([
        { key: 'copyTitle', value: 'Page two (copy)' }
      ])
      expect(model.buttons[0].text).toBe('Copy page')
      expect(model.buttons[1]).toEqual({
        href: backUrl,
        text: 'Cancel',
        classes: 'govuk-button--secondary'
      })
    })

    it('should fall back to the first question title when page has no title', () => {
      const definition = buildStubDefinition({
        pages: [
          buildQuestionPage({
            id: 'p1',
            title: '',
            components: [
              buildTextFieldComponent({ title: 'What is your name?' })
            ]
          })
        ]
      })

      const model = copyPageConfirmationPageViewModel(
        testFormMetadata,
        definition,
        'p1'
      )

      expect(model.bodyHeadingText).toBe(
        'Are you sure you want to copy Page 1, "What is your name?"?'
      )
      expect(model.bodyText).toContain('named "What is your name? (copy)"')
      expect(model.bodyText).toContain('This page has 1 question.')
    })
  })

  describe('getNextCopyTitle', () => {
    /**
     * @param {string[]} titles
     */
    const buildDefinition = (titles) =>
      /** @type {FormDefinition} */ (
        /** @type {unknown} */ ({ pages: titles.map((title) => ({ title })) })
      )

    it('should return "(copy)" when no copies exist', () => {
      const definition = buildDefinition(['Page one', 'Page two'])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy)')
    })

    it('should return "(copy1)" when only "(copy)" exists', () => {
      const definition = buildDefinition(['Page one', 'Page one (copy)'])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy1)')
    })

    it('should increment from the highest existing copy number', () => {
      const definition = buildDefinition([
        'Page one',
        'Page one (copy)',
        'Page one (copy7)',
        'Page one (copy3)'
      ])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy8)')
    })

    it('should handle multi-digit copy numbers', () => {
      const definition = buildDefinition(['Page one', 'Page one (copy12)'])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy13)')
    })

    it('should count copies of a page that has no heading', () => {
      const definition = buildStubDefinition({
        pages: ['What is your name?', 'What is your name? (copy)'].map(
          (title) =>
            buildQuestionPage({
              title: '',
              components: [buildTextFieldComponent({ title })]
            })
        )
      })
      expect(getNextCopyTitle('What is your name?', definition)).toBe(
        'What is your name? (copy1)'
      )
    })

    it('should ignore titles that only start with the copy prefix', () => {
      const definition = buildDefinition(['Page one', 'Page one (copy) extra'])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy)')
    })

    it('should ignore copies of other pages', () => {
      const definition = buildDefinition([
        'Page one',
        'Page two',
        'Page two (copy5)'
      ])
      expect(getNextCopyTitle('Page one', definition)).toBe('Page one (copy)')
    })

    it('should handle titles containing regex special characters', () => {
      const definition = buildDefinition([
        'What is (your) name?',
        'What is (your) name? (copy)'
      ])
      expect(getNextCopyTitle('What is (your) name?', definition)).toBe(
        'What is (your) name? (copy1)'
      )
    })
  })
})

/**
 * @import { FormDefinition, FormEditor } from '@defra/forms-model'
 * @import { ErrorDetails } from '~/src/common/helpers/types.js'
 */
