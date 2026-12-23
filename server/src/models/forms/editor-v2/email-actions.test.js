import {
  buildDefinition,
  testFormDefinitionWithMultipleV2Conditions
} from '~/src/__stubs__/form-definition.js'
import { testFormMetadata } from '~/src/__stubs__/form-metadata.js'
import {
  NO_CONDITION_TEXT,
  buildConditionItems,
  buildDefaultEmail,
  buildOutputRows,
  describeRemovedAllOutputs,
  describeRemovedOutput,
  emailActionsViewModel,
  formatDescription,
  getConditionName,
  removeAllEmailsViewModel,
  resolveFormValues
} from '~/src/models/forms/editor-v2/email-actions.js'

const conditionId = 'd5e9f931-e151-4dd6-a2b9-68a03f3537e2'

const definitionWithOutputs = buildDefinition({
  ...testFormDefinitionWithMultipleV2Conditions,
  outputs: [
    {
      emailAddress: 'unconditional@defra.gov.uk',
      audience: 'human',
      version: '1'
    },
    {
      emailAddress: 'conditional@defra.gov.uk',
      audience: 'machine',
      version: '1',
      condition: conditionId
    }
  ]
})

describe('email actions view model', () => {
  describe('formatDescription', () => {
    test('should describe human-readable output', () => {
      expect(formatDescription('human', '1')).toBe('Human-readable')
    })

    test('should describe machine-readable output with its version', () => {
      expect(formatDescription('machine', '2')).toBe(
        'Machine-readable (version 2)'
      )
    })
  })

  describe('buildDefaultEmail', () => {
    test('should default to human-readable when the definition has no output', () => {
      expect(buildDefaultEmail(testFormMetadata, buildDefinition({}))).toEqual({
        emailAddress: 'Not set',
        format: 'Human-readable',
        changeHref: '/library/my-form-slug/edit/notification-email'
      })
    })

    test('should use the metadata email and the definition output format', () => {
      expect(
        buildDefaultEmail(
          { ...testFormMetadata, notificationEmail: 'notify@defra.gov.uk' },
          buildDefinition({ output: { audience: 'machine', version: '1' } })
        )
      ).toEqual({
        emailAddress: 'notify@defra.gov.uk',
        format: 'Machine-readable (version 1)',
        changeHref: '/library/my-form-slug/edit/notification-email'
      })
    })
  })

  describe('getConditionName', () => {
    test('should fall back to every submission when there is no condition', () => {
      expect(getConditionName(definitionWithOutputs, undefined)).toBe(
        NO_CONDITION_TEXT
      )
    })

    test('should fall back to every submission when the condition is missing', () => {
      expect(getConditionName(definitionWithOutputs, 'not-a-condition')).toBe(
        NO_CONDITION_TEXT
      )
    })

    test('should return the condition display name', () => {
      expect(getConditionName(definitionWithOutputs, conditionId)).toBe(
        'isBobV2'
      )
    })
  })

  describe('buildConditionItems', () => {
    test('should list every submission first and select it by default', () => {
      const items = buildConditionItems(definitionWithOutputs)

      expect(items[0]).toEqual({
        text: NO_CONDITION_TEXT,
        value: '',
        selected: true
      })
      expect(items.length).toBeGreaterThan(1)
    })

    test('should select the supplied condition', () => {
      const items = buildConditionItems(definitionWithOutputs, conditionId)

      expect(items[0].selected).toBe(false)
      expect(items.find((item) => item.value === conditionId)?.selected).toBe(
        true
      )
    })
  })

  describe('buildOutputRows', () => {
    test('should return only default row when there are no outputs', () => {
      const rows = buildOutputRows(
        'my-form-slug',
        buildDefinition({}),
        testFormMetadata
      )
      expect(rows).toHaveLength(1)

      expect(rows[0][0]).toEqual({ text: 'Not set' })
      expect(rows[0][1]).toEqual({
        text: 'If a submission is not delivered to another email address'
      })
      expect(rows[0][2]).toEqual({ text: 'Human-readable' })
      expect(rows[0][3].html).toContain(
        'href="/library/my-form-slug/edit/notification-email"'
      )
    })

    test('should list each output with its condition, format and actions', () => {
      const rows = buildOutputRows('my-form-slug', definitionWithOutputs, {
        ...testFormMetadata,
        notificationEmail: 'notify@test.com'
      })

      expect(rows).toHaveLength(3)

      expect(rows[0][0]).toEqual({ text: 'unconditional@defra.gov.uk' })
      expect(rows[0][1]).toEqual({ text: NO_CONDITION_TEXT })
      expect(rows[0][2]).toEqual({ text: 'Human-readable' })
      expect(rows[0][3].html).toContain(
        'href="/library/my-form-slug/editor-v2/email-actions/0#email-address-form"'
      )
      expect(rows[0][3].html).toContain(
        'action="/library/my-form-slug/editor-v2/email-actions/0/remove"'
      )

      expect(rows[1][1]).toEqual({ text: 'isBobV2' })
      expect(rows[1][2]).toEqual({ text: 'Machine-readable (version 1)' })

      expect(rows[2][0]).toEqual({ text: 'notify@test.com' })
      expect(rows[2][1]).toEqual({
        text: 'If a submission is not delivered to another email address'
      })
    })
  })

  describe('describeRemovedOutput', () => {
    test('should describe an unconditional address', () => {
      const [output] = /** @type {Output[]} */ (definitionWithOutputs.outputs)

      expect(describeRemovedOutput(definitionWithOutputs, output)).toBe(
        'Removed email: unconditional@defra.gov.uk in Human-readable format, sent: Every submission (no condition).'
      )
    })

    test('should describe a conditional machine-readable address', () => {
      const output = /** @type {Output[]} */ (definitionWithOutputs.outputs)[1]

      expect(describeRemovedOutput(definitionWithOutputs, output)).toBe(
        'Removed email: conditional@defra.gov.uk in Machine-readable (version 1) format, sent: isBobV2.'
      )
    })
  })

  describe('describeRemovedAllOutputs', () => {
    test('should describe a single address removed', () => {
      expect(describeRemovedAllOutputs(1)).toBe(
        'Removed the only additional email address.'
      )
    })

    test('should describe several addresses removed', () => {
      expect(describeRemovedAllOutputs(3)).toBe(
        'Removed all 3 additional email addresses.'
      )
    })
  })

  describe('removeAllEmailsViewModel', () => {
    test('should warn about every address being removed', () => {
      const model = removeAllEmailsViewModel(
        testFormMetadata,
        definitionWithOutputs
      )

      expect(model.pageTitle).toBe(
        'Remove all additional email addresses - Test form'
      )
      expect(model.backLink).toEqual({
        href: '/library/my-form-slug/editor-v2/email-actions',
        text: 'Back to email actions'
      })
      expect(model.bodyHeadingText).toBe(
        'Are you sure you want to remove all additional email addresses?'
      )
      expect(model.bodyText).toBe(
        'All 2 additional email addresses below will be removed. This does not affect the default email address.'
      )
      expect(model.bodyWarning.html).toContain('You cannot undo this action.')
      expect(model.bodyWarning.html).toContain(
        '<li>unconditional@defra.gov.uk in Human-readable format, sent: Every submission (no condition)</li>'
      )
      expect(model.bodyWarning.html).toContain(
        '<li>conditional@defra.gov.uk in Machine-readable (version 1) format, sent: isBobV2</li>'
      )
    })

    test('should escape HTML in a condition name', () => {
      const model = removeAllEmailsViewModel(
        testFormMetadata,
        buildDefinition({
          ...definitionWithOutputs,
          conditions: definitionWithOutputs.conditions.map((condition) => ({
            ...condition,
            displayName: '<img src=x onerror=alert(1)>'
          }))
        })
      )

      expect(model.bodyWarning.html).toContain(
        'sent: &lt;img src=x onerror=alert(1)&gt;</li>'
      )
    })

    test('should word the warning for a single address', () => {
      const model = removeAllEmailsViewModel(
        testFormMetadata,
        buildDefinition({
          ...definitionWithOutputs,
          outputs: [/** @type {Output[]} */ (definitionWithOutputs.outputs)[0]]
        })
      )

      expect(model.bodyText).toBe(
        'The additional email address below will be removed. This does not affect the default email address.'
      )
    })

    test('should offer the removal and a way back', () => {
      const model = removeAllEmailsViewModel(
        testFormMetadata,
        definitionWithOutputs
      )

      expect(model.buttons).toEqual([
        {
          text: 'Remove all email addresses',
          classes: 'govuk-button--warning',
          preventDoubleClick: true
        },
        {
          href: '/library/my-form-slug/editor-v2/email-actions',
          text: 'Cancel',
          classes: 'govuk-button--secondary'
        }
      ])
    })
  })

  describe('resolveFormValues', () => {
    test('should return empty defaults when adding', () => {
      expect(resolveFormValues(definitionWithOutputs)).toEqual({
        condition: '',
        emailAddress: '',
        audience: 'human',
        machineVersion: '2'
      })
    })

    test('should return the output being amended', () => {
      expect(resolveFormValues(definitionWithOutputs, 1)).toEqual({
        condition: conditionId,
        emailAddress: 'conditional@defra.gov.uk',
        audience: 'machine',
        machineVersion: '1'
      })
    })

    test('should prefer the submitted values', () => {
      expect(
        resolveFormValues(definitionWithOutputs, 1, {
          emailAddress: 'typo@defra.gov.uk',
          audience: 'human'
        })
      ).toEqual({
        condition: conditionId,
        emailAddress: 'typo@defra.gov.uk',
        audience: 'human',
        machineVersion: '1'
      })
    })
  })

  describe('emailActionsViewModel', () => {
    test('should build the add state', () => {
      const model = emailActionsViewModel(
        testFormMetadata,
        definitionWithOutputs
      )

      expect(model.pageTitle).toBe('Email actions - Test form')
      expect(model.backLink).toEqual({
        href: '/library/my-form-slug/editor-v2/advanced-settings',
        text: 'Back to advanced settings'
      })
      expect(model.isEditing).toBe(false)
      expect(model.addFormHeading).toBe('Add a new email address')
      expect(model.buttonText).toBe('Save new email address')
      expect(model.formAction).toBe(
        '/library/my-form-slug/editor-v2/email-actions'
      )
      expect(model.conditionsManagerHref).toBe(
        '/library/my-form-slug/editor-v2/conditions'
      )
    })

    test('should end the table with a remove all row', () => {
      const model = emailActionsViewModel(
        testFormMetadata,
        definitionWithOutputs
      )

      // Two addresses, then the row holding the action on all of them
      expect(model.outputsTable.rows).toHaveLength(4)

      const lastRow = model.outputsTable.rows[3]

      expect(lastRow.slice(0, 3)).toEqual([
        { text: '' },
        { text: '' },
        { text: '' }
      ])
      expect(lastRow[3].html).toContain(
        'href="/library/my-form-slug/editor-v2/email-actions/remove-all"'
      )
      expect(lastRow[3].html).toContain(
        'class="govuk-link govuk-link--no-visited-state"'
      )
      expect(lastRow[3].html).toContain('Remove all')
      expect(lastRow[3].html).toContain(
        '<span class="govuk-visually-hidden"> additional email addresses</span>'
      )
    })

    test('should not offer a remove all when there are no addresses', () => {
      const model = emailActionsViewModel(testFormMetadata, buildDefinition({}))

      const lastRow =
        model.outputsTable.rows[model.outputsTable.rows.length - 1]
      expect(lastRow[0].text).toBe('Not set')
      expect(lastRow[1].text).toBe(
        'If a submission is not delivered to another email address'
      )
      expect(lastRow[2].text).toBe('Human-readable')
    })

    test('should build the amend state', () => {
      const model = emailActionsViewModel(
        testFormMetadata,
        definitionWithOutputs,
        { editIndex: 1 }
      )

      expect(model.isEditing).toBe(true)
      expect(model.addFormHeading).toBe('Change email address')
      expect(model.buttonText).toBe('Save changes')
      expect(model.formAction).toBe(
        '/library/my-form-slug/editor-v2/email-actions/1'
      )
      expect(model.formValues.emailAddress).toBe('conditional@defra.gov.uk')
    })

    test('should surface validation errors', () => {
      const model = emailActionsViewModel(
        testFormMetadata,
        definitionWithOutputs,
        {
          validation: {
            formValues: {
              condition: '',
              emailAddress: 'nope',
              audience: 'human'
            },
            formErrors: {
              emailAddress: {
                text: 'Enter an email address in the correct format, like name@example.gov.uk',
                href: '#emailAddress'
              }
            }
          }
        }
      )

      expect(model.errorList).toEqual([
        {
          text: 'Enter an email address in the correct format, like name@example.gov.uk',
          href: '#emailAddress'
        }
      ])
      expect(model.formValues.emailAddress).toBe('nope')
    })

    test('should block adding once the limit is reached', () => {
      const outputs = Array.from({ length: 20 }, (_ignore, index) => ({
        emailAddress: `inbox-${index}@defra.gov.uk`,
        audience: /** @type {const} */ ('human'),
        version: '1'
      }))

      const model = emailActionsViewModel(
        testFormMetadata,
        buildDefinition({ outputs })
      )

      expect(model.atLimit).toBe(true)
    })

    test('should still allow an amend at the limit', () => {
      const outputs = Array.from({ length: 20 }, (_ignore, index) => ({
        emailAddress: `inbox-${index}@defra.gov.uk`,
        audience: /** @type {const} */ ('human'),
        version: '1'
      }))

      const model = emailActionsViewModel(
        testFormMetadata,
        buildDefinition({ outputs }),
        { editIndex: 0 }
      )

      expect(model.atLimit).toBe(false)
    })
  })
})

/**
 * @import { Output } from '@defra/forms-model'
 */
