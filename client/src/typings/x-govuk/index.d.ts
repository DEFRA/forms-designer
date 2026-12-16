declare module '@x-govuk/govuk-prototype-components' {
  /**
   * Warns the user before leaving the page if a form has unsaved changes
   */
  export class WarnOnUnsavedChanges {
    constructor($module: HTMLElement)
    init(): void
  }
}
