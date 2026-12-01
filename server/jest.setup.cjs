import { hostname } from 'node:os'
import { join } from 'node:path'

const { Duration } = require('luxon')

// Stop dependencies that import `dotenv/config` (such as the forms engine
// plugin) loading the developer's local `.env` file into tests
process.env.DOTENV_CONFIG_PATH = join(__dirname, '.env.not-used-in-tests')

process.env.APP_BASE_URL = `http://${hostname()}:3000`
process.env.AUDIT_URL = 'http://localhost:3003'
process.env.AZURE_CLIENT_ID = 'dummy'
process.env.AZURE_CLIENT_SECRET = 'dummy'
process.env.ENTITLEMENT_URL = 'http://localhost:3003'
process.env.MANAGER_URL = 'http://localhost:3001'
process.env.OIDC_WELL_KNOWN_CONFIGURATION_URL =
  'http://localhost:5556/.well-known/openid-configuration'
process.env.PREVIEW_URL = 'http://localhost:3009'
process.env.REDIS_HOST = 'dummy'
process.env.REDIS_KEY_PREFIX = 'forms-designer'
process.env.REDIS_PASSWORD = 'dummy'
process.env.REDIS_USERNAME = 'dummy'
process.env.ROLE_EDITOR_GROUP_ID = 'valid-test-group'
process.env.SESSION_COOKIE_PASSWORD = 'test-env-session-cookie-password'
process.env.SESSION_COOKIE_TTL = Duration.fromObject({ days: 1 })
  .as('milliseconds')
  .toString()
process.env.SESSION_TTL = Duration.fromObject({ days: 28 })
  .as('milliseconds')
  .toString()
process.env.FILE_DOWNLOAD_PASSWORD_TTL = Duration.fromObject({ days: 1 })
  .as('milliseconds')
  .toString()
process.env.SUBMISSION_URL = 'http://localhost:3002'
process.env.SNS_ENDPOINT = 'http://localhost:4566'
process.env.SNS_TOPIC_ARN =
  'arn:aws:sns:eu-west-2:000000000000:forms_designer_events'
process.env.ORDNANCE_SURVEY_API_KEY = 'dummy'
process.env.ORDNANCE_SURVEY_API_SECRET = 'dummy'
process.env.NEWLS_CWT_LISTENER_URL = 'http://localhost:3008'
process.env.NOTIFY_URL = 'http://localhost:3004'
process.env.SHAREPOINT_URL = 'http://localhost:3007'
process.env.ENVIRONMENT = 'local'
process.env.AWS_REGION = 'eu-west-2'
process.env.FEATURE_FLAG_USE_ENTITLEMENT_API = 'false'
process.env.FEATURE_FLAG_ALLOW_CONDITIONAL_EMAILS = 'true'
process.env.FEATURE_FLAG_ALLOW_PAYMENTS = 'false'
process.env.FEATURE_FLAG_ALLOW_GEOSPATIAL = 'false'
process.env.FEATURE_FLAG_ALLOW_COPY_ANSWERS = 'true'
process.env.FRAME_ANCESTORS = 'https://defra.sharepoint.com'
process.env.FEEDBACK_RETENTION_PERIOD_IN_MONTHS = '18'
process.env.SUBMISSIONS_RETENTION_PERIOD_IN_MONTHS = '18'
process.env.RETRIEVAL_ID_RELEASE_DATE = '2026-06-01T00:00:00.000Z'
