import { ComponentType } from '@defra/forms-model'

import {
  testFormDefinitionWithAGuidancePage,
  testFormDefinitionWithExistingGuidance,
  testFormDefinitionWithExistingSummaryDeclaration,
  testFormDefinitionWithMultipleV2Conditions,
  testFormDefinitionWithMultipleV2ConditionsWithUnassigned,
  testFormDefinitionWithNoPages,
  testFormDefinitionWithNoQuestions,
  testFormDefinitionWithPayment,
  testFormDefinitionWithRepeater,
  testFormDefinitionWithTwoPagesAndQuestions,
  testFormDefinitionWithTwoQuestions
} from '~/src/__stubs__/form-definition.js'
import {
  buildConditionsFilter,
  determineEditUrl,
  hideFirstGuidance,
  isGuidancePage,
  mapCondition,
  mapMarkdown,
  mapPageData,
  mapQuestionRows,
  mapTitle
} from '~/src/models/forms/editor-v2/pages.js'

/**
 * @param {ComponentDef[] | undefined} components
 */
function insertGuidanceAtTop(components) {
  if (!components) {
    return
  }

  components.unshift({
    id: '8045384f-b03a-49d8-bc0f-b8d2eb14765d',
    name: 'markdown',
    title: 'markdown',
    type: ComponentType.Markdown,
    content: '# line1\r\n## line2\r\n### line3',
    options: {}
  })
}

describe('editor-v2 - pages model', () => {
  describe('mapPageData', () => {
    test('should return unchanged definition if no pages', () => {
      const res = mapPageData('slug', testFormDefinitionWithNoPages, undefined)
      expect(res).toEqual(testFormDefinitionWithNoPages)
    })
    test('should populate page title from first question title', () => {
      const definitionWithNoPageTitles = {
        ...testFormDefinitionWithTwoQuestions
      }
      definitionWithNoPageTitles.pages[0].title = ''
      const res = mapPageData('slug', definitionWithNoPageTitles, undefined)
      expect(res.pages[0].title).toBe('This is your first question')
    })
    test('should populate page titles from first question title on multiple pages', () => {
      const definitionWithNoPageTitles = {
        ...testFormDefinitionWithTwoPagesAndQuestions
      }
      definitionWithNoPageTitles.pages[0].title = ''
      definitionWithNoPageTitles.pages[1].title = ''
      const res = mapPageData('slug', definitionWithNoPageTitles, undefined)
      expect(res.pages[0].title).toBe('This is your first question')
      expect(res.pages[1].title).toBe('This is your first question - page two')
    })
    test('should filter pages based on filtered conditions', () => {
      const definitionWithConditions = {
        ...testFormDefinitionWithMultipleV2Conditions
      }
      definitionWithConditions.pages[2].condition =
        '4a82930a-b8f5-498c-adae-6158bb2aeeb5'
      const res = mapPageData('slug', definitionWithConditions, [
        '4a82930a-b8f5-498c-adae-6158bb2aeeb5'
      ])
      expect(res.pages[0].title).toBe('Fave animal')
      expect(res.pages[1].title).toBe('Check your answers')
    })

    test('should include sectionInfo when page has a section', () => {
      const definitionWithSection = {
        ...testFormDefinitionWithTwoQuestions,
        sections: [
          {
            id: 'section-1',
            name: 'section',
            title: 'Test Section',
            hideTitle: false
          }
        ]
      }
      definitionWithSection.pages[0].section = 'section-1'
      const res = mapPageData('slug', definitionWithSection, undefined)
      expect(/** @type {*} */ (res.pages[0]).sectionInfo).toEqual({
        id: 'section-1',
        title: 'Test Section',
        hideTitle: false,
        changeUrl:
          '/library/slug/editor-v2/page/p2/check-answers-settings/sections'
      })
    })

    test('should have undefined sectionInfo when page has no section', () => {
      const res = mapPageData(
        'slug',
        testFormDefinitionWithNoQuestions,
        undefined
      )
      expect(/** @type {*} */ (res.pages[0]).sectionInfo).toBeUndefined()
    })

    test('should include sectionInfo when page has empty title', () => {
      const definitionWithSection = {
        ...testFormDefinitionWithTwoQuestions,
        sections: [
          {
            id: 'section-1',
            name: 'section',
            title: 'Test Section',
            hideTitle: true
          }
        ]
      }
      definitionWithSection.pages[0].title = ''
      definitionWithSection.pages[0].section = 'section-1'
      const res = mapPageData('slug', definitionWithSection, undefined)
      expect(/** @type {*} */ (res.pages[0]).sectionInfo).toEqual({
        id: 'section-1',
        title: 'Test Section',
        hideTitle: true,
        changeUrl:
          '/library/slug/editor-v2/page/p2/check-answers-settings/sections'
      })
    })
  })

  describe('mapPageData display order (DF-832)', () => {
    test('renders Summary before Payment in the listing, regardless of array order', () => {
      const res = mapPageData('slug', testFormDefinitionWithPayment, undefined)
      const titles = res.pages.map((p) => p.title)
      const summaryIdx = titles.findIndex((t) => t === 'Check your answers')
      const paymentIdx = titles.findIndex((t) => t === 'Payment')
      expect(summaryIdx).toBeGreaterThanOrEqual(0)
      expect(paymentIdx).toBeGreaterThanOrEqual(0)
      expect(summaryIdx).toBeLessThan(paymentIdx)
    })

    test('preserves original definition.pages index in pageNum despite sorted display order', () => {
      // testFormDefinitionWithPayment authors order: [PaymentPage(p1), SummaryPage(p2)]
      // Display order: SummaryPage, PaymentPage
      // pageNum still reflects the authored order: Payment is page 1, Summary is page 2.
      const res = mapPageData('slug', testFormDefinitionWithPayment, undefined)
      const summary = /** @type {*} */ (
        res.pages.find((p) => p.title === 'Check your answers')
      )
      const payment = /** @type {*} */ (
        res.pages.find((p) => p.title === 'Payment')
      )
      expect(payment.pageNum).toBe(1)
      expect(summary.pageNum).toBe(2)
    })

    test('Total amount falls back to first conditional amount when default is zero', () => {
      const def = structuredClone(testFormDefinitionWithPayment)
      const paymentComp = /** @type {*} */ (def.pages[0]).components[0]
      paymentComp.options.amount = 0
      paymentComp.options.conditionalAmounts = [
        { amount: 12, condition: 'c1' },
        { amount: 30, condition: 'c2' }
      ]
      const res = mapQuestionRows(def, def.pages[0])
      expect(res[1]).toEqual({
        key: { text: 'Total amount' },
        value: { text: '£12.00' }
      })
    })

    test('Total amount renders £0.00 when default is zero and no conditional amounts exist', () => {
      const def = structuredClone(testFormDefinitionWithPayment)
      const paymentComp = /** @type {*} */ (def.pages[0]).components[0]
      paymentComp.options.amount = 0
      paymentComp.options.conditionalAmounts = []
      const res = mapQuestionRows(def, def.pages[0])
      expect(res[1]).toEqual({
        key: { text: 'Total amount' },
        value: { text: '£0.00' }
      })
    })

    test('Terminal pages should remain in the display order', () => {
      const def = structuredClone(testFormDefinitionWithPayment)
      def.pages.push(
        /** @type {*} */ ({
          id: 'p3',
          path: '/exit',
          title: 'You cannot continue',
          controller: 'TerminalPageController',
          next: [],
          components: []
        })
      )
      const res = mapPageData('slug', def, undefined)
      const titles = res.pages.map((p) => p.title)
      expect(titles.indexOf('You cannot continue')).toBe(0)
      expect(titles.indexOf('Payment')).toBe(2)
    })
  })

  describe('mapQuestionRows', () => {
    test('should map question rows', () => {
      const resPageOneQuestions = mapQuestionRows(
        testFormDefinitionWithTwoPagesAndQuestions,
        testFormDefinitionWithTwoPagesAndQuestions.pages[0]
      )

      const resPageTwoQuestions = mapQuestionRows(
        testFormDefinitionWithTwoPagesAndQuestions,
        testFormDefinitionWithTwoPagesAndQuestions.pages[1]
      )

      const resPageSummaryQuestions = mapQuestionRows(
        testFormDefinitionWithTwoPagesAndQuestions,
        testFormDefinitionWithTwoPagesAndQuestions.pages[2]
      )

      const resPageSummaryExistingMarkdown = mapQuestionRows(
        testFormDefinitionWithExistingSummaryDeclaration,
        testFormDefinitionWithExistingSummaryDeclaration.pages[1]
      )

      const resPageSummaryRepeater = mapQuestionRows(
        testFormDefinitionWithRepeater,
        testFormDefinitionWithRepeater.pages[0]
      )

      const resPagePayment = mapQuestionRows(
        testFormDefinitionWithPayment,
        testFormDefinitionWithPayment.pages[0]
      )

      const conditionTestDefinition = structuredClone(
        testFormDefinitionWithMultipleV2Conditions
      )
      // Assign a condition to first page
      conditionTestDefinition.pages[0].condition =
        'd5e9f931-e151-4dd6-a2b9-68a03f3537e2'

      const resPageCondition = mapQuestionRows(
        conditionTestDefinition,
        conditionTestDefinition.pages[0]
      )

      expect(resPageOneQuestions).toHaveLength(2)
      expect(resPageOneQuestions[0]).toEqual({
        key: {
          text: 'Question 1'
        },
        value: {
          text: 'This is your first question'
        }
      })
      expect(resPageOneQuestions[1]).toEqual({
        key: {
          text: 'Question 2'
        },
        value: {
          text: 'This is your second question'
        }
      })

      expect(resPageTwoQuestions).toHaveLength(2)
      expect(resPageTwoQuestions[0]).toEqual({
        key: {
          text: 'Question 1'
        },
        value: {
          text: 'This is your first question - page two'
        }
      })
      expect(resPageTwoQuestions[1]).toEqual({
        key: {
          text: 'Question 2'
        },
        value: {
          text: 'This is your second question - page two (optional)'
        }
      })
      expect(resPageSummaryQuestions).toHaveLength(0)

      expect(resPageSummaryExistingMarkdown).toHaveLength(1)
      expect(resPageSummaryExistingMarkdown[0]).toEqual({
        key: {
          text: 'Declaration'
        },
        value: {
          html: '<pre class="break-on-newlines"><p class="govuk-body">Declaration text</p></pre>',
          classes: 'with-ellipsis'
        }
      })

      // Payment page with single PaymentField component - details should be populated
      expect(resPagePayment).toHaveLength(2)
      expect(resPagePayment[0]).toEqual({
        key: {
          text: 'Payment for'
        },
        value: {
          text: 'Payment description'
        }
      })
      expect(resPagePayment[1]).toEqual({
        key: {
          text: 'Total amount'
        },
        value: {
          text: '£250.00'
        }
      })

      expect(resPageSummaryRepeater).toHaveLength(1)

      expect(resPageSummaryRepeater[0]).toEqual({
        key: {
          text: 'People can answer'
        },
        value: {
          text: 'More than once'
        }
      })

      expect(resPageCondition).toHaveLength(1)

      expect(resPageCondition[0].key).toEqual({
        text: 'Page shown when'
      })
      expect(resPageCondition[0].value?.html).toContain(
        '<span class="govuk-!-font-weight-bold">isBobV2</span>'
      )
      expect(resPageCondition[0].value?.html).toContain(
        '<div class="govuk-!-margin-left-3 govuk-!-margin-top-1 with-ellipsis">&#39;What is your full name&#39; is &#39;bob&#39;</div>'
      )
    })
  })

  describe('hideFirstGuidance', () => {
    test('should return unchanged page if no guidance components at first position', () => {
      const [page1, page2] = /** @type {PageQuestion[]} */ (
        testFormDefinitionWithTwoQuestions.pages
      )
      const page1Res = /** @type {PageQuestion} */ (hideFirstGuidance(page1))
      expect(page1Res.components).toEqual(page1.components)
      const page2Res = /** @type {PageQuestion} */ (hideFirstGuidance(page2))
      expect(page2Res.components).toEqual(page2.components)
    })

    test('should hide guidance component if at first position', () => {
      const testFormWithTwoGuidances = {
        ...testFormDefinitionWithTwoPagesAndQuestions
      }
      const [page1, page2, page3] = /** @type {PageQuestion[]} */ (
        testFormWithTwoGuidances.pages
      )
      const blankPage = testFormDefinitionWithNoQuestions.pages[0]
      insertGuidanceAtTop(page1.components)
      insertGuidanceAtTop(page2.components)
      expect(page1.components).toHaveLength(3)
      expect(page2.components).toHaveLength(3)

      const page1Res = /** @type {PageQuestion} */ (hideFirstGuidance(page1))
      expect(page1Res.components).toHaveLength(2)
      expect(page1Res.components[0].type).toBe(ComponentType.TextField)
      const page2Res = /** @type {PageQuestion} */ (hideFirstGuidance(page2))
      expect(page2Res.components).toHaveLength(2)
      expect(page2Res.components[0].type).toBe(ComponentType.TextField)
      const page3Res = /** @type {PageQuestion} */ (hideFirstGuidance(page3))
      expect(page3Res.components).toEqual([])
      const page4Res = /** @type {PageQuestion} */ (
        hideFirstGuidance(blankPage)
      )
      expect(page4Res.components).toEqual([])
    })

    test('should not hide guidance component if the only thing on a page', () => {
      const testFormWithGuidancePage = {
        ...testFormDefinitionWithAGuidancePage
      }
      const [page1] = testFormWithGuidancePage.pages
      const page1Res = /** @type {PageQuestion} */ (hideFirstGuidance(page1))
      expect(page1Res).toEqual(page1)
    })
  })

  describe('determineEditUrl', () => {
    test('should return end page edit url', () => {
      const [page1] = testFormDefinitionWithTwoQuestions.pages
      const url = determineEditUrl(page1, true, '/edit-base/')
      expect(url).toBe('/edit-base/p1/check-answers-settings')
    })
    test('should return guidance url', () => {
      const [page1] = testFormDefinitionWithAGuidancePage.pages
      const url = determineEditUrl(page1, false, '/edit-base/')
      expect(url).toBe('/edit-base/p1/guidance/c1')
    })
    test('should return questions url', () => {
      const [page1] = testFormDefinitionWithTwoQuestions.pages
      const url = determineEditUrl(page1, false, '/edit-base/')
      expect(url).toBe('/edit-base/p1/questions')
    })
  })

  describe('mapCondition', () => {
    test('should give correct html', () => {
      expect(
        mapCondition(
          /** @type {ConditionDetails} */ ({
            pageCondition: 'condId1',
            pageConditionDetails: {
              displayName: 'My first condition'
            },
            pageConditionPresentationString:
              "'What is your favourite colour' is 'Red'"
          })
        )
      ).toEqual({
        key: {
          text: 'Page shown when'
        },
        value: {
          html: `<ul class="govuk-list">
        <li class="govuk-!-margin-bottom-2" style="display: flex; align-items: flex-start;">
          <span class="govuk-checkboxes__tick green-tick">✓</span>
          <div>
            <span class="govuk-!-font-weight-bold">My first condition</span>
            <div class="govuk-!-margin-left-3 govuk-!-margin-top-1 with-ellipsis">&#39;What is your favourite colour&#39; is &#39;Red&#39;</div>
          </div>
        </li>
      </ul>`
        }
      })
    })
  })

  describe('escaping', () => {
    const script = '<img src=x onerror=alert(1)>'
    const escaped = '&lt;img src=x onerror=alert(1)&gt;'

    test('should escape HTML in condition names and wording', () => {
      const { value } = mapCondition(
        /** @type {ConditionDetails} */ ({
          pageConditionDetails: { displayName: `Name ${script}` },
          pageConditionPresentationString: `Wording ${script}`
        })
      )

      expect(value).toHaveProperty(
        'html',
        expect.stringContaining(`Name ${escaped}`)
      )
      expect(value).toHaveProperty(
        'html',
        expect.stringContaining(`Wording ${escaped}`)
      )
      expect(value).toHaveProperty('html', expect.not.stringContaining('<img'))
    })

    test('should escape HTML in guidance', () => {
      const { value } = mapMarkdown(
        /** @type {MarkdownComponent} */ ({ content: script }),
        false
      )

      expect(value).toHaveProperty(
        'html',
        `<pre class="break-on-newlines"><p class="govuk-body">${escaped}</p></pre>`
      )
    })
  })

  describe('mapMarkdown', () => {
    test('should give title of Declaration', () => {
      expect(
        mapMarkdown(
          /** @type {MarkdownComponent} */ ({ content: 'Some markdown' }),
          true
        )
      ).toEqual({
        key: {
          text: 'Declaration'
        },
        value: {
          html: '<pre class="break-on-newlines"><p class="govuk-body">Some markdown</p></pre>',
          classes: 'with-ellipsis'
        }
      })
    })
    test('should give title of Markdown', () => {
      expect(
        mapMarkdown(
          /** @type {MarkdownComponent} */ ({ content: 'Some markdown' }),
          false
        )
      ).toEqual({
        key: {
          text: 'Guidance'
        },
        value: {
          html: '<pre class="break-on-newlines"><p class="govuk-body">Some markdown</p></pre>',
          classes: 'with-ellipsis'
        }
      })
    })
  })

  describe('isGuidancePage', () => {
    test('should return false if page has no components', () => {
      const [page1] = testFormDefinitionWithNoQuestions.pages
      expect(isGuidancePage(page1)).toBeFalsy()
    })
    test('should return false if page has components but not guidance', () => {
      const [page1] = testFormDefinitionWithTwoQuestions.pages
      expect(isGuidancePage(page1)).toBeFalsy()
    })
    test('should return true if page is guidance page', () => {
      const [page1] = testFormDefinitionWithExistingGuidance.pages
      expect(isGuidancePage(page1)).toBeTruthy()
    })
  })

  describe('buildConditionsFilter', () => {
    test('should filter pages based on filtered conditions, and handle unassigned conditions', () => {
      const definitionWithConditions = {
        ...testFormDefinitionWithMultipleV2ConditionsWithUnassigned
      }
      definitionWithConditions.pages[2].condition =
        '4a82930a-b8f5-498c-adae-6158bb2aeeb5'
      const res = buildConditionsFilter(definitionWithConditions, [
        '4a82930a-b8f5-498c-adae-6158bb2aeeb5'
      ])
      expect(res.applied).toEqual(['isFaveColourRedV2'])
      expect(res.available.items).toEqual([
        {
          checked: true,
          text: 'isFaveColourRedV2',
          value: '4a82930a-b8f5-498c-adae-6158bb2aeeb5'
        }
      ])
      expect(res.notAvailable).toEqual([
        'isBobAndFaveColourRedV2',
        'isBobV2',
        'isUnassignedCond'
      ])
    })
  })

  describe('mapTitle', () => {
    test('should generate correct title', () => {
      expect(mapTitle(testFormDefinitionWithPayment.pages[0])).toBe('Payment')
      expect(
        mapTitle(testFormDefinitionWithExistingSummaryDeclaration.pages[1])
      ).toBe('Check your answers')
    })
  })
})

/**
 * @import { ComponentDef, ConditionDetails, ConditionWrapperV2, MarkdownComponent, PageQuestion } from '@defra/forms-model'
 */
