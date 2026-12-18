import { CopyPageMetricName } from '@defra/forms-model'

import {
  COPY_PAGE_SUB_TITLE,
  COPY_PAGE_TITLE,
  COPY_PAGE_TOP_FORM_TITLE
} from '~/src/models/admin/metrics-constants.js'

/**
 * Copy page metrics: how many times someone copied a page, and which forms they copied pages from most often
 * @type {CopyActivityConfig}
 */
export const copyPageConfig = {
  metricName: CopyPageMetricName.CopyPage,
  topFormMetricName: CopyPageMetricName.CopyPageTopForm,
  title: COPY_PAGE_TITLE,
  topFormTitle: COPY_PAGE_TOP_FORM_TITLE,
  subtitle: COPY_PAGE_SUB_TITLE,
  copiedItemNoun: 'page',
  sectionDescription:
    'How many times someone used Copy page, and which form they copied pages from most often.',
  tableTitle: 'Forms that pages were copied from',
  tableDescription:
    'Forms where someone copied at least one page. Select a column heading to sort the table.',
  countColumnTitle: 'Pages copied'
}

/**
 * @import { CopyActivityConfig } from '~/src/models/admin/metrics-copy-activity.js'
 */
