import { CopyFormMetricName } from '@defra/forms-model'

import {
  COPY_FORM_SUB_TITLE,
  COPY_FORM_TITLE,
  COPY_FORM_TOP_FORM_TITLE
} from '~/src/models/admin/metrics-constants.js'

/**
 * Copy form metrics: how many times someone copied a form, and which forms they copied most often
 * @type {CopyActivityConfig}
 */
export const copyFormConfig = {
  metricName: CopyFormMetricName.CopyForm,
  topFormMetricName: CopyFormMetricName.CopyFormTopForm,
  title: COPY_FORM_TITLE,
  topFormTitle: COPY_FORM_TOP_FORM_TITLE,
  subtitle: COPY_FORM_SUB_TITLE,
  splitBySourceStatus: true,
  copiedItemNoun: 'form',
  sectionDescription:
    'How many times someone used Make a copy of this form, and which form was copied most often.',
  tableTitle: 'Forms that were copied',
  tableDescription:
    'Every form that was used as a copy source in this period. Select a column heading to sort the table.',
  countColumnTitle: 'Times copied'
}

/**
 * @import { CopyActivityConfig } from '~/src/models/admin/metrics-copy-activity.js'
 */
