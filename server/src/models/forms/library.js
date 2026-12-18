import {
  FormFilterStatus,
  FormLibraryActions,
  FormStatus,
  SchemaVersion,
  buildPaginationPages
} from '@defra/forms-model'

import { buildEntry } from '~/src/common/nunjucks/context/build-navigation.js'
import config from '~/src/config.js'
import * as forms from '~/src/lib/forms.js'
import {
  formOverviewBackLink,
  formOverviewPath,
  formsLibraryBackLink,
  formsLibraryPath,
  formsSupportPath
} from '~/src/models/links.js'

/**
 * Maps API sort field names to URL query parameter values
 * @type {Record<string, string>}
 */
const SORT_FIELD_MAP = {
  updatedAt: 'updated',
  title: 'title'
}

const FORM_DEFINITION_TITLE = 'Definition'
const FORM_METADATA_TITLE = 'Metadata'
const FORM_DEFINITION_TAB = 'definition'
const FORM_METADATA_TAB = 'metadata'

/**
 * @typedef {object} ListViewModel
 * @property {string} pageTitle - The number of items per page.
 * @property {{ text: string }} pageHeading - The page heading.
 * @property {{ text: string }} [pageDescription] - The page description.
 * @property {{ text: string, href: string, classes?: string }[]} [pageActions] - The page actions.
 * @property {FormMetadata[]} formItems - The form items.
 * @property {PaginationResultWithPages | undefined} pagination - The pagination details, including pages for the pagination component.
 * @property {string} [notification] - The notification to display
 * @property {SortingOptions | undefined} sorting - The sorting options.
 * @property {SearchOptions | undefined} search - The search options.
 * @property {{ filters: FilterOptions | undefined }} meta - The metadata containing filter options.
 */

/**
 * Dynamically add 'Offline' as a status option as this sits as a separate param in the search (not in 'statuses')
 * @param {SearchOptions | undefined} searchMeta
 * @param {FilterOptions | undefined} filtersMeta
 */
export function handleOfflineAsStatus(searchMeta, filtersMeta) {
  // @ts-expect-error - dynamic property
  if (filtersMeta?.statuses) {
    // @ts-expect-error - dynamic property
    filtersMeta.statuses.push(FormFilterStatus.Offline)
    if (searchMeta?.offline && searchMeta.status) {
      // @ts-expect-error - dynamic property
      searchMeta.status.push(FormFilterStatus.Offline)
    }
  }
}

/**
 * @param {string} token
 * @param {QueryOptions} listOptions
 * @param {string} [notification] - success notification to display
 * @returns {Promise<ListViewModel>}
 */
export async function listViewModel(token, listOptions, notification) {
  const pageTitle = 'Forms library'

  const formResponse = await forms.list(token, listOptions)

  const formItems = formResponse.data
  const paginationMeta = formResponse.meta.pagination ?? undefined
  const sortingMeta = formResponse.meta.sorting ?? undefined
  const searchMeta = formResponse.meta.search ?? undefined
  const filtersMeta = formResponse.meta.filters ?? undefined

  handleOfflineAsStatus(searchMeta, filtersMeta)

  let pagination
  if (paginationMeta) {
    const pages = buildPaginationPages(
      paginationMeta.page,
      paginationMeta.totalPages,
      (pageNumber) =>
        createLibraryPageHref(
          pageNumber,
          paginationMeta.perPage,
          sortingMeta,
          searchMeta
        )
    )
    pagination = {
      ...paginationMeta,
      pages
    }
  }

  return {
    pageTitle,
    pageHeading: {
      text: pageTitle
    },
    pageDescription: {
      text: 'Create or search for a form.'
    },
    pageActions: [
      {
        text: 'Create a new form',
        href: '/create',
        classes: 'govuk-button--inverse'
      }
    ],
    formItems,
    pagination,
    sorting: sortingMeta,
    search: searchMeta,
    notification,
    meta: {
      filters: filtersMeta
    }
  }
}

/**
 * Creates a href for a library pagination page
 * @param {number} pageNumber - The page number
 * @param {number} perPage - Items per page
 * @param {SortingOptions} [sorting] - Sorting options
 * @param {SearchOptions} [search] - Search options
 * @returns {string} The href for the page
 */
function createLibraryPageHref(pageNumber, perPage, sorting, search) {
  const queryParams = new URLSearchParams({
    page: pageNumber.toString(),
    perPage: perPage.toString()
  })

  if (sorting?.sortBy && sorting.order) {
    const sortValue = SORT_FIELD_MAP[sorting.sortBy] ?? sorting.sortBy

    const sortOrder =
      sorting.order.charAt(0).toUpperCase() + sorting.order.slice(1)
    queryParams.set('sort', `${sortValue}${sortOrder}`)
  }

  if (search?.title) {
    queryParams.set('title', search.title)
  }

  if (search?.author !== undefined) {
    queryParams.set('author', search.author === '' ? 'all' : search.author)
  }

  if (search?.organisations?.length) {
    search.organisations.forEach((org) =>
      queryParams.append('organisations', org)
    )
  }

  if (search?.status?.length) {
    search.status.forEach((status) => queryParams.append('status', status))
  }

  return `${formsLibraryPath}?${queryParams}`
}

/**
 * @param {string} formPath
 * @param { FormDefinition | undefined } formDefinition
 */
function overviewCTA(formPath, formDefinition) {
  const editorV1Path = `${formPath}/editor`
  const editorV2Path = `${formPath}/editor-v2/pages`
  const isV2Schema = formDefinition?.schema === SchemaVersion.V2

  const v1Buttons = [
    {
      text: 'Edit draft (new editor)',
      classes:
        'govuk-button--secondary-quiet govuk-button--secondary-defra-quiet',
      href: editorV2Path
    },
    {
      text: 'Edit draft (legacy editor)',
      classes: 'govuk-button--secondary-quiet'
    },
    {
      text: 'Make draft live',
      attributes: {
        formaction: `${formPath}/manage-form/make-draft-live`
      }
    }
  ]

  const v2Buttons = [
    {
      text: 'Edit draft',
      classes: 'govuk-button--secondary-quiet'
    },
    {
      text: 'Make draft live',
      attributes: {
        formaction: `${formPath}/manage-form/make-draft-live`
      }
    }
  ]

  return {
    isV2Schema,
    draftButtons: isV2Schema ? v2Buttons : v1Buttons,
    formAction: isV2Schema ? editorV2Path : editorV1Path
  }
}

/**
 * @param {FormMetadata} metadata
 * @param { FormDefinition|undefined } formDef
 * @param {string} [notification] - success notification to display
 */
export function overviewViewModel(metadata, formDef, notification) {
  const pageTitle = metadata.title
  const formPath = formOverviewPath(metadata.slug)
  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    formDef,
    'Overview'
  )
  const { isV2Schema, formAction, draftButtons } = overviewCTA(
    formPath,
    formDef
  )
  const offlineButton = metadata.offline
    ? {
        text: 'Republish offline form',
        classes: 'govuk-button--secondary',
        href: `${formPath}/manage-form/${FormLibraryActions.MAKE_ONLINE}`
      }
    : {
        text: 'Take form offline',
        classes: 'govuk-button--secondary',
        href: `${formPath}/manage-form/${FormLibraryActions.TAKE_OFFLINE}`
      }
  const extraButtons = metadata.live ? [offlineButton] : []
  const actions =
    isV2Schema && metadata.draft
      ? [
          {
            text: 'Edit draft',
            href: formAction,
            classes: 'govuk-button--inverse'
          }
        ]
      : []
  const deleteDraftHref = `${formPath}/delete-draft`
  const copyDraftHref = `${formPath}/copy/${FormStatus.Draft}`
  const copyLiveHref = `${formPath}/copy/${FormStatus.Live}`

  return {
    backLink: formsLibraryBackLink,
    navigation,
    pageTitle,
    pageHeading: {
      text: pageTitle,
      size: 'large'
    },
    form: metadata,
    formManage: {
      heading: {
        text: 'Manage form',
        size: 'medium',
        level: '2'
      },

      // Adjust default action when draft is available
      ...(!metadata.draft
        ? {
            action: `${formPath}/manage-form/${FormLibraryActions.CREATE_DRAFT_FROM_LIVE}`,
            method: 'POST'
          }
        : {
            action: formAction,
            method: 'GET'
          }),

      // Adjust buttons when draft is available
      buttons: !metadata.draft
        ? [
            {
              text: 'Create draft to edit'
            }
          ].concat(extraButtons)
        : draftButtons.concat(extraButtons),
      links: metadata.draft
        ? [
            {
              text: 'Delete draft',
              href: deleteDraftHref
            }
          ]
        : []
    },
    previewUrl: config.previewUrl,
    notification,
    actions,
    deleteDraftHref,
    copyDraftHref,
    copyLiveHref
  }
}

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 */
export function editorViewModel(metadata, definition) {
  const pageTitle = metadata.title
  const formPath = formOverviewPath(metadata.slug)

  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Editor'
  )

  return {
    backLink: formOverviewBackLink(metadata.slug),
    navigation,
    pageTitle,
    pageHeading: {
      text: pageTitle,
      size: 'large'
    },
    form: metadata,
    formDefinition: definition,
    previewUrl: config.previewUrl
  }
}

/**
 * @param {FormMetadata} metadata
 * @param {FormDefinition} definition
 * @param { string | undefined } activeTab
 */
export function infoViewModel(
  metadata,
  definition,
  activeTab = FORM_METADATA_TAB
) {
  const pageTitle = metadata.title
  const formPath = formOverviewPath(metadata.slug)

  const navigation = getFormSpecificNavigation(
    formPath,
    metadata,
    definition,
    'Editor'
  )

  const tabs = [
    { title: FORM_METADATA_TITLE, link: FORM_METADATA_TAB },
    { title: FORM_DEFINITION_TITLE, link: FORM_DEFINITION_TAB }
  ]

  const tabConfig = tabs.map((tab) => ({
    title: tab.title,
    link: `${formOverviewPath(metadata.slug)}/info/${tab.link}`,
    isActive: tab.link === activeTab
  }))

  return {
    backLink: formOverviewBackLink(metadata.slug),
    navigation,
    pageTitle,
    pageHeading: {
      text: pageTitle,
      size: 'large'
    },
    jsonData:
      activeTab === FORM_DEFINITION_TAB
        ? JSON.stringify(definition, null, 2)
        : JSON.stringify(metadata, null, 2),
    tabConfig
  }
}

/**
 * Returns the navigation bar items as an array. Where activePage matches
 * a page, that page will have isActive:true set.
 * @param {string} formPath
 * @param {FormMetadata} metadata
 * @param { FormDefinition | undefined } draftFormDefinition
 * @param {string} activePage
 */
export function getFormSpecificNavigation(
  formPath,
  metadata,
  draftFormDefinition,
  activePage = ''
) {
  const navigationItems = [
    ['Forms library', formsLibraryPath],
    ['Overview', formPath],
    ['Responses', `${formPath}/editor-v2/responses`],
    ['Form history', `${formPath}/history`]
  ]

  if (metadata.draft) {
    const draftEditorLink =
      draftFormDefinition?.schema === SchemaVersion.V2
        ? `${formPath}/editor-v2/pages`
        : `${formPath}/editor`
    navigationItems.push(['Editor', draftEditorLink])
  }

  navigationItems.push(['Support', formsSupportPath])

  return navigationItems.map(([menuName, path]) =>
    buildEntry(menuName, path, { isActive: menuName === activePage })
  )
}

/**
 * @import { FormDefinition, FormMetadata, PaginationResultWithPages, QueryOptions, SortingOptions, SearchOptions, FilterOptions } from '@defra/forms-model'
 */
