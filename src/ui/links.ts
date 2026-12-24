import { language } from '../i18n/index.svelte'

export const REPOSITORY = 'https://github.com/igorleclerc/otex-editor'

/** Une page de la documentation, dans la langue de l'interface. */
export const documentation = (page = '') => `https://igorleclerc.github.io/otex-editor/${language() === 'fr' ? 'fr/' : ''}${page}`
