import api from '~/src/routes/forms/api.js'
import contactEmail from '~/src/routes/forms/contact/email.js'
import contactOnline from '~/src/routes/forms/contact/online.js'
import contactPhone from '~/src/routes/forms/contact/phone.js'
import copyForm from '~/src/routes/forms/copy-form.js'
import create from '~/src/routes/forms/create.js'
import edit from '~/src/routes/forms/edit.js'
import editorAdvancedSettings from '~/src/routes/forms/editor-v2/advanced-settings.js'
import editorCheckAnswersOverview from '~/src/routes/forms/editor-v2/check-answers-settings/check-answers-overview.js'
import confirmationEmailSettings from '~/src/routes/forms/editor-v2/check-answers-settings/confirmation-email-settings.js'
import editorCheckAnswersSettings from '~/src/routes/forms/editor-v2/check-answers-settings/declaration-settings.js'
import referenceNumberSettings from '~/src/routes/forms/editor-v2/check-answers-settings/reference-number-settings.js'
import editorRenameSection from '~/src/routes/forms/editor-v2/check-answers-settings/rename-section.js'
import editorSections from '~/src/routes/forms/editor-v2/check-answers-settings/sections.js'
import userFeedbackSettings from '~/src/routes/forms/editor-v2/check-answers-settings/user-feedback-settings.js'
import editorConditionCheckChanges from '~/src/routes/forms/editor-v2/condition-check-changes.js'
import editorConditionDelete from '~/src/routes/forms/editor-v2/condition-delete.js'
import editorCondition from '~/src/routes/forms/editor-v2/condition.js'
import editorConditionsJoin from '~/src/routes/forms/editor-v2/conditions-join.js'
import editorConditions from '~/src/routes/forms/editor-v2/conditions.js'
import editorDownload from '~/src/routes/forms/editor-v2/download.js'
import editorEditListResolve from '~/src/routes/forms/editor-v2/edit-list-resolve.js'
import editorEmailActions from '~/src/routes/forms/editor-v2/email-actions.js'
import editorError from '~/src/routes/forms/editor-v2/error.js'
import editorGuidance from '~/src/routes/forms/editor-v2/guidance.js'
import editorListItemDelete from '~/src/routes/forms/editor-v2/list-item-delete.js'
import editorMigrate from '~/src/routes/forms/editor-v2/migrate.js'
import editorPage from '~/src/routes/forms/editor-v2/page.js'
import editorPagesReorder from '~/src/routes/forms/editor-v2/pages-reorder.js'
import editorPages from '~/src/routes/forms/editor-v2/pages.js'
import editorQuestionDetails from '~/src/routes/forms/editor-v2/question-details.js'
import editorQuestionDelete from '~/src/routes/forms/editor-v2/question-or-page-delete.js'
import editorQuestion from '~/src/routes/forms/editor-v2/question-type.js'
import editorQuestions from '~/src/routes/forms/editor-v2/questions.js'
import editorResponses from '~/src/routes/forms/editor-v2/responses.js'
import editorReusePreviousAnswers from '~/src/routes/forms/editor-v2/reuse-previous-answers.js'
import editorSectionsReorder from '~/src/routes/forms/editor-v2/sections-reorder.js'
import editorState from '~/src/routes/forms/editor-v2/state.js'
import editorTranslations from '~/src/routes/forms/editor-v2/translations.js'
import editorUpload from '~/src/routes/forms/editor-v2/upload.js'
import formLifecycle from '~/src/routes/forms/form-lifecycle.js'
import history from '~/src/routes/forms/history.js'
import library from '~/src/routes/forms/library.js'
import notificationEmail from '~/src/routes/forms/notification-email.js'
import privacyNotice from '~/src/routes/forms/privacy-notice.js'
import submissionGuidance from '~/src/routes/forms/submission-guidance.js'
import termsAndConditions from '~/src/routes/forms/terms-and-conditions.js'

export default [
  api,
  copyForm,
  create,
  edit,
  editorMigrate,
  editorGuidance,
  editorPages,
  editorPagesReorder,
  editorAdvancedSettings,
  editorPage,
  editorQuestion,
  editorQuestionDelete,
  editorQuestionDetails,
  editorQuestions,
  editorResponses,
  editorState,
  editorListItemDelete,
  editorCheckAnswersOverview,
  editorCheckAnswersSettings,
  editorSections,
  editorRenameSection,
  editorSectionsReorder,
  editorConditionCheckChanges,
  editorConditionDelete,
  editorCondition,
  editorConditions,
  editorConditionsJoin,
  editorError,
  editorUpload,
  editorDownload,
  editorEditListResolve,
  editorEmailActions,
  editorReusePreviousAnswers,
  editorTranslations,
  history,
  library,
  formLifecycle,
  contactPhone,
  contactEmail,
  contactOnline,
  submissionGuidance,
  privacyNotice,
  termsAndConditions,
  notificationEmail,
  confirmationEmailSettings,
  referenceNumberSettings,
  userFeedbackSettings
].flat()
