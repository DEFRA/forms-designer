import {
  ComponentType,
  ConditionType,
  Engine,
  OperatorName
} from '@defra/forms-model'
import {
  buildDefinition,
  buildFileUploadPage,
  buildMarkdownComponent,
  buildMetaData,
  buildQuestionPage,
  buildRepeaterPage,
  buildSummaryPage,
  buildTextFieldComponent
} from '@defra/forms-model/stubs'

import { buildPaymentComponent } from '~/src/__stubs__/form-definition.js'
import {
  constructReorderQuestion,
  dummyRenderer,
  getPreviewModel,
  hasUnderlyingHeadingData,
  mapQuestionTitle,
  questionsViewModel
} from '~/src/models/forms/editor-v2/questions.js'

describe('editor-v2 - questions model', () => {
  describe('hasUnderlyingData', () => {
    test('should return true if value 1 supplied', () => {
      expect(hasUnderlyingHeadingData('value', undefined)).toBeTruthy()
      expect(hasUnderlyingHeadingData('value', '')).toBeTruthy()
    })
    test('should return true if value 2 supplied', () => {
      expect(hasUnderlyingHeadingData(undefined, 'value')).toBeTruthy()
      expect(hasUnderlyingHeadingData('', 'value')).toBeTruthy()
    })
    test('should return true if both values supplied', () => {
      expect(hasUnderlyingHeadingData('val1', 'val2')).toBeTruthy()
    })
    test('should return false if neither value supplied', () => {
      expect(hasUnderlyingHeadingData(undefined, undefined)).toBeFalsy()
      expect(hasUnderlyingHeadingData(undefined, '')).toBeFalsy()
      expect(hasUnderlyingHeadingData('', undefined)).toBeFalsy()
      expect(hasUnderlyingHeadingData('', '')).toBeFalsy()
    })
  })

  describe('questionsViewModel', () => {
    const metadata = buildMetaData({
      slug: 'environmental-permit-application',
      title: 'Environmental Permit Application'
    })
    const pageId = 'farm-details-page'
    const conditionId = 'cattle-farm-condition'
    const componentId = 'farm-type-field'

    /** @type {ConditionWrapperV2} */
    const mockCondition = {
      id: conditionId,
      displayName: 'Show if cattle farming',
      items: [
        {
          id: 'cattle-farm-check',
          componentId,
          operator: OperatorName.Is,
          type: ConditionType.StringValue,
          value: 'cattle'
        }
      ]
    }

    const testComponent = buildTextFieldComponent({
      id: componentId,
      name: 'farmType',
      title: 'What type of farming do you do?'
    })

    const emptyReorderDetails = {
      action: undefined,
      focus: undefined,
      questionOrder: undefined
    }

    it('should not show repeater option if page type is FileUpload controller', () => {
      const definition = buildDefinition({
        pages: [buildFileUploadPage({ id: pageId }), buildSummaryPage()],
        engine: Engine.V2
      })

      const modelResult = questionsViewModel(
        metadata,
        definition,
        pageId,
        emptyReorderDetails
      )
      expect(modelResult.fields.repeater).toBeUndefined()
    })

    it('should show repeater option if page type is Question controller', () => {
      const definition = buildDefinition({
        pages: [
          buildQuestionPage({
            id: pageId,
            components: [buildTextFieldComponent()]
          }),
          buildSummaryPage()
        ],
        engine: Engine.V2
      })
      const modelResult = questionsViewModel(
        metadata,
        definition,
        pageId,
        emptyReorderDetails
      )
      expect(modelResult.fields.repeater).toBeDefined()
    })

    describe('copy page button', () => {
      /** @type {[string, Page][]} */
      const copyablePages = [
        ['question', buildQuestionPage({ id: pageId })],
        ['repeater', buildRepeaterPage({ id: pageId })],
        ['file upload', buildFileUploadPage({ id: pageId })]
      ]

      /** @type {[string, Page][]} */
      const endPages = [
        [
          'payment',
          buildQuestionPage({
            id: pageId,
            components: [buildPaymentComponent()]
          })
        ],
        ['check answers', buildSummaryPage({ id: pageId })]
      ]

      it.each(copyablePages)('should show for a %s page', (_type, page) => {
        const { showCopyButton } = questionsViewModel(
          metadata,
          buildDefinition({ pages: [page] }),
          pageId,
          emptyReorderDetails
        )
        expect(showCopyButton).toBe(true)
      })

      it.each(endPages)('should not show for a %s page', (_type, page) => {
        const { showCopyButton } = questionsViewModel(
          metadata,
          buildDefinition({ pages: [page] }),
          pageId,
          emptyReorderDetails
        )
        expect(showCopyButton).toBe(false)
      })
    })

    describe('page condition integration', () => {
      it('should include page condition details when page has a condition', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              condition: conditionId,
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [mockCondition],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.conditionDetails.pageCondition).toBe(conditionId)
        expect(result.conditionDetails.pageConditionDetails).toEqual(
          mockCondition
        )
        expect(
          result.conditionDetails.pageConditionPresentationString
        ).toBeTruthy()
        expect(
          typeof result.conditionDetails.pageConditionPresentationString
        ).toBe('string')
        expect(result.hasPageCondition).toBe(true)
      })

      it('should have empty condition details when page has no condition', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [mockCondition],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.conditionDetails.pageCondition).toBeUndefined()
        expect(result.conditionDetails.pageConditionDetails).toBeUndefined()
        expect(
          result.conditionDetails.pageConditionPresentationString
        ).toBeNull()
        expect(result.hasPageCondition).toBe(false)
      })

      it('should have empty condition details when page condition does not exist in definition', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              condition: 'missing-permit-condition',
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [mockCondition],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.conditionDetails.pageCondition).toBe(
          'missing-permit-condition'
        )
        expect(result.conditionDetails.pageConditionDetails).toBeUndefined()
        expect(
          result.conditionDetails.pageConditionPresentationString
        ).toBeNull()
        expect(result.hasPageCondition).toBe(false)
      })

      it('should set currentTab to overview', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.currentTab).toBe('overview')
      })

      it('should handle multiple conditions correctly', () => {
        /** @type {ConditionWrapperV2} */
        const anotherCondition = {
          id: 'organic-farming-condition',
          displayName: 'Show if organic farming',
          items: [
            {
              id: 'organic-farm-check',
              componentId,
              operator: OperatorName.Is,
              type: ConditionType.StringValue,
              value: 'organic'
            }
          ]
        }

        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              condition: conditionId,
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [mockCondition, anotherCondition],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.conditionDetails.pageCondition).toBe(conditionId)
        expect(result.conditionDetails.pageConditionDetails).toEqual(
          mockCondition
        )
        expect(result.hasPageCondition).toBe(true)
      })

      it('should handle empty conditions array', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result.conditionDetails.pageCondition).toBeUndefined()
        expect(result.conditionDetails.pageConditionDetails).toBeUndefined()
        expect(
          result.conditionDetails.pageConditionPresentationString
        ).toBeNull()
        expect(result.hasPageCondition).toBe(false)
      })
    })

    describe('basic view model properties', () => {
      it('should include all required properties', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: 'Farm Details',
              components: [
                buildMarkdownComponent({ content: 'Some info' }),
                testComponent
              ]
            }),
            buildSummaryPage()
          ],
          conditions: [],
          engine: Engine.V2
        })

        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )

        expect(result).toHaveProperty('cardTitle', 'Page 1 overview')
        expect(result).toHaveProperty('cardCaption', 'Content')
        expect(result).toHaveProperty('currentTab', 'overview')
        expect(result).toHaveProperty('baseUrl')
        expect(result).toHaveProperty('navigation')
        expect(result).toHaveProperty('questionRows')
        expect(result).toHaveProperty('previewPageUrl')
        expect(result).toHaveProperty('conditionDetails')
        expect(result).toHaveProperty('hasPageCondition')
        expect(result).toHaveProperty('previewModel')
        expect(result.previewModel.pageTitle.text).toBe('Farm Details')
        // @ts-expect-error - checking for property that should be undefined
        expect(result.errorTemplates).toBeUndefined()
        const components = result.previewModel.components
        expect(components).toEqual([
          {
            model: {
              classes: '',
              content: '<p>Some info</p>\n',
              id: expect.stringContaining('markdown'),
              name: 'markdown'
            },
            questionType: 'Markdown'
          },
          {
            model: {
              classes: '',
              hint: {
                classes: '',
                text: ''
              },
              id: expect.stringContaining('inputField'),
              label: {
                classes: 'govuk-label--m',
                isPageHeading: true,
                text: 'What type of farming do you do?'
              },
              name: 'inputField',
              previewClasses: ''
            },
            questionType: 'TextField'
          }
        ])
      })

      it('should include the page title required properties', () => {
        const definition = buildDefinition({
          pages: [
            buildQuestionPage({
              id: pageId,
              title: '',
              components: [testComponent]
            }),
            buildSummaryPage()
          ],
          conditions: [],
          engine: Engine.V2
        })
        const result = questionsViewModel(
          metadata,
          definition,
          pageId,
          emptyReorderDetails
        )
        const previewModel = result.previewModel
        const pageTitle = previewModel.pageTitle
        expect(pageTitle.text).toBe('')
        expect(pageTitle.classes).toBe('')
        expect(previewModel.errorTemplates?.baseErrors.length).toBeGreaterThan(
          0
        )
        expect(previewModel.components).toEqual([
          {
            model: {
              classes: '',
              hint: {
                classes: '',
                text: ''
              },
              id: expect.stringContaining('inputField'),
              label: {
                classes: 'govuk-label--l',
                isPageHeading: true,
                text: 'What type of farming do you do?'
              },
              name: 'inputField',
              previewClasses: ''
            },
            questionType: ComponentType.TextField
          }
        ])
      })
    })
  })

  describe('getPreviewModel', () => {
    it('should get preview model with empty components', () => {
      const page = buildQuestionPage({
        title: 'Page title',
        components: undefined
      })
      const definition = buildDefinition({
        pages: [page]
      })
      const previewModel = getPreviewModel(
        page,
        definition,
        '/page-preview-url',
        '/error-preview-url'
      )
      expect(previewModel.pageTitle.text).toBe('Page title')
      expect(previewModel.previewErrorsUrl).toBe('/error-preview-url')
      expect(previewModel.previewPageUrl).toBe('/page-preview-url')
      expect(previewModel.sectionTitle).toBeUndefined()
    })
    it('should get preview model with repeater page', () => {
      const page = buildRepeaterPage({
        title: 'Page title',
        components: undefined,
        repeat: {
          options: {
            name: 'fawfed',
            title: 'Simple question responses'
          },
          schema: {
            min: 1,
            max: 3
          }
        }
      })
      const definition = buildDefinition({
        pages: [page]
      })
      const previewModel = getPreviewModel(
        page,
        definition,
        '/page-preview-url',
        '/error-preview-url'
      )
      expect(previewModel.pageTitle.text).toBe('Page title')
      expect(previewModel.previewErrorsUrl).toBe('/error-preview-url')
      expect(previewModel.previewPageUrl).toBe('/page-preview-url')
      expect(previewModel.sectionTitle).toEqual({
        classes: '',
        text: 'Simple question responses 1'
      })
    })
    it('should get preview model with section info', () => {
      const page = buildQuestionPage({
        title: 'Page title',
        components: undefined
      })
      const definition = buildDefinition({
        pages: [page]
      })
      const sectionInfo = {
        id: 'section1',
        title: 'My Test Section',
        hideTitle: false,
        changeUrl: '/some/url'
      }
      const previewModel = getPreviewModel(
        page,
        definition,
        '/page-preview-url',
        '/error-preview-url',
        '',
        false,
        sectionInfo
      )
      expect(previewModel.pageTitle.text).toBe('Page title')
      expect(previewModel.sectionTitle).toEqual({
        classes: '',
        text: 'My Test Section'
      })
    })
    it('should hide section title when hideTitle is true', () => {
      const page = buildQuestionPage({
        title: 'Page title',
        components: undefined
      })
      const definition = buildDefinition({
        pages: [page]
      })
      const sectionInfo = {
        id: 'section1',
        title: 'My Hidden Section',
        hideTitle: true,
        changeUrl: '/some/url'
      }
      const previewModel = getPreviewModel(
        page,
        definition,
        '/page-preview-url',
        '/error-preview-url',
        '',
        false,
        sectionInfo
      )
      expect(previewModel.sectionTitle).toBeUndefined()
    })
  })

  describe('dummyRenderer', () => {
    it('render should fail', () => {
      expect(() =>
        dummyRenderer.render('text', {
          pageTitle: { text: '', classes: '' },
          components: [],
          guidance: { text: '', classes: '' }
        })
      ).toThrow('Not implemented')
    })
  })

  describe('constructReorderQuestion', () => {
    it('should add focus details to component when not in focus', () => {
      const component = buildTextFieldComponent()
      const res = constructReorderQuestion(component, {
        button: 'some button val',
        itemId: 'other'
      })
      expect(res).toEqual({
        id: '407dd0d7-cce9-4f43-8e1f-7d89cb698875',
        isFocus: false,
        name: 'TextField',
        options: {},
        prevFocusDirection: 'some button val',
        schema: {},
        title: 'Text field',
        hint: '',
        type: 'TextField'
      })
    })

    it('should add focus details to component when is in focus', () => {
      const component = buildTextFieldComponent()
      const res = constructReorderQuestion(component, {
        button: 'some button val',
        itemId: '407dd0d7-cce9-4f43-8e1f-7d89cb698875'
      })
      expect(res).toEqual({
        id: '407dd0d7-cce9-4f43-8e1f-7d89cb698875',
        isFocus: true,
        name: 'TextField',
        options: {},
        prevFocusDirection: 'some button val',
        schema: {},
        title: 'Text field',
        hint: '',
        type: 'TextField'
      })
    })
  })

  describe('mapQuestionTitle', () => {
    test('should map title', () => {
      expect(mapQuestionTitle(buildPaymentComponent())).toBe('Payment required')
      expect(mapQuestionTitle(buildTextFieldComponent())).toBe('Text field')
      expect(
        mapQuestionTitle(
          buildTextFieldComponent({
            options: { required: false }
          })
        )
      ).toBe('Text field (optional)')
    })
  })
})

/**
 * @import { ConditionWrapperV2, Page } from '@defra/forms-model'
 */
