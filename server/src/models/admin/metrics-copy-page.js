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
  subtitle: COPY_PAGE_SUB_TITLE
}

/**
 * @import { CopyActivityConfig } from '~/src/models/admin/metrics-copy-activity.js'
 */
