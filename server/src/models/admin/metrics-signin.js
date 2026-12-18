import { SigninMetricName } from '@defra/forms-model'

import {
  ACCOUNT_DELETIONS_TITLE,
  ACCOUNT_RECOVERY_DETAILS_NOT_MATCHED_TITLE,
  ACCOUNT_RECOVERY_JOURNEYS_TITLE,
  EMAIL_ADDRESS_UPDATES_TITLE,
  INCORRECT_CODE_ENTERED_TITLE,
  PHONE_NUMBER_UPDATES_TITLE,
  REGISTRATIONS_TITLE,
  SIGN_IN_SUB_TITLE,
  SUCCESSFUL_AUTHENTICATIONS_TITLE,
  TOO_MANY_CODE_REQUESTS_TITLE
} from '~/src/models/admin/metrics-constants.js'
import { mapFunctionalAreaMetrics } from '~/src/models/admin/metrics-helper.js'

const INVERT_COLOURS = { invertColours: true }

/**
 * Tiles shown on the sign-in tab
 * @type {TileDefinition[]}
 */
export const SIGNIN_TILES = [
  { metricName: SigninMetricName.Registration, title: REGISTRATIONS_TITLE },
  {
    metricName: SigninMetricName.SuccessfulAuthentication,
    title: SUCCESSFUL_AUTHENTICATIONS_TITLE
  },
  {
    metricName: SigninMetricName.TooManyCodeRequests,
    title: TOO_MANY_CODE_REQUESTS_TITLE,
    options: INVERT_COLOURS
  },
  {
    metricName: SigninMetricName.IncorrectCodeEntered,
    title: INCORRECT_CODE_ENTERED_TITLE,
    options: INVERT_COLOURS
  },
  {
    metricName: SigninMetricName.AccountDeletion,
    title: ACCOUNT_DELETIONS_TITLE
  },
  {
    metricName: SigninMetricName.EmailAddressUpdate,
    title: EMAIL_ADDRESS_UPDATES_TITLE
  },
  {
    metricName: SigninMetricName.PhoneNumberUpdate,
    title: PHONE_NUMBER_UPDATES_TITLE
  },
  {
    metricName: SigninMetricName.AccountRecoveryJourney,
    title: ACCOUNT_RECOVERY_JOURNEYS_TITLE
  },
  {
    metricName: SigninMetricName.AccountRecoveryDetailsNotMatched,
    title: ACCOUNT_RECOVERY_DETAILS_NOT_MATCHED_TITLE,
    options: INVERT_COLOURS
  }
]

/**
 * @param {FunctionalAreaTotalsMetric} totals
 * @param {TilePeriodNames} tilePeriodNames
 */
export function mapSigninMetrics(totals, tilePeriodNames) {
  return mapFunctionalAreaMetrics(
    totals,
    tilePeriodNames,
    SIGN_IN_SUB_TITLE,
    SIGNIN_TILES
  )
}

/**
 * @import { FunctionalAreaTotalsMetric } from '@defra/forms-model'
 * @import { TileDefinition, TilePeriodNames } from '~/src/models/admin/metrics-types.js'
 */
