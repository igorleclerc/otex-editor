/**
 * L'interface nomme ses icônes comme Lucide. Chaque ligne donne leur équivalent dans les autres familles, dans
 * l'ordre de `FAMILIES`. Un nom absent (`null`) laisse le dessin de Lucide.
 * La construction de l'application lit ce fichier et n'emporte que ces icônes : voir `icons-plugin.ts`.
 */
export const FAMILIES = ['ph', 'tabler', 'fluent', 'material-symbols', 'bi', 'carbon', 'iconoir', 'hugeicons'] as const

type Row = Record<(typeof FAMILIES)[number], string | null>
const row = (...names: (string | null)[]) => Object.fromEntries(FAMILIES.map((family, at) => [family, names[at]])) as Row

export const NAMES = {
  'a-large-small': row('text-aa', 'letter-case', 'text-font-size', 'format-size', 'type', 'text-font', 'text-size', 'text-font'),
  'arrow-down': row('arrow-down', 'arrow-down', 'arrow-down', 'arrow-downward', 'arrow-down', 'arrow-down', 'arrow-down', 'arrow-down-02'),
  'arrow-down-to-line': row('arrow-line-down', 'arrow-bar-to-down', 'align-bottom', 'vertical-align-bottom', 'arrow-bar-down', 'down-to-bottom', 'align-bottom-box', 'arrow-down-to-line'),
  'arrow-left': row('arrow-left', 'arrow-left', 'arrow-left', 'arrow-back', 'arrow-left', 'arrow-left', 'arrow-left', 'arrow-left-02'),
  'arrow-left-right': row('arrows-left-right', 'arrows-left-right', 'arrow-swap', 'swap-horiz', 'arrow-left-right', 'arrows-horizontal', 'data-transfer-both', 'arrow-left-right'),
  'arrow-left-to-line': row('arrow-line-left', 'arrow-bar-to-left', 'align-left', 'align-horizontal-left', 'arrow-bar-left', null, 'align-left-box', 'arrow-left-to-line'),
  'arrow-right-to-line': row('arrow-line-right', 'arrow-bar-to-right', 'align-right', 'align-horizontal-right', 'arrow-bar-right', null, 'align-right-box', 'arrow-right-to-line'),
  'arrow-up': row('arrow-up', 'arrow-up', 'arrow-up', 'arrow-upward', 'arrow-up', 'arrow-up', 'arrow-up', 'arrow-up-02'),
  'arrow-up-to-line': row('arrow-line-up', 'arrow-bar-to-up', 'align-top', 'vertical-align-top', 'arrow-bar-up', 'up-to-top', 'align-top-box', 'arrow-up-to-line'),
  'book-marked': row('book-bookmark', 'book-2', 'book', 'book', 'journal-bookmark', 'book', 'bookmark-book', 'book-bookmark-01'),
  'case-sensitive': row('text-aa', 'letter-case', 'text-case-title', 'match-case', 'type', 'text-font', 'font-size', 'text-font'),
  check: row('check', 'check', 'checkmark', 'check', 'check-lg', 'checkmark', 'check', 'tick-02'),
  'chevron-down': row('caret-down', 'chevron-down', 'chevron-down', 'keyboard-arrow-down', 'chevron-down', 'chevron-down', 'nav-arrow-down', 'arrow-down-01'),
  'chevrons-left': row('caret-double-left', 'chevrons-left', 'chevron-double-left', 'keyboard-double-arrow-left', 'chevron-double-left', 'double-chevron-left', 'fast-arrow-left', 'arrow-left-double'),
  'clipboard-paste': row('clipboard-text', 'clipboard-text', 'clipboard-paste', 'content-paste', 'clipboard', 'paste', 'paste-clipboard', 'clipboard-paste'),
  clock: row('clock', 'clock', 'clock', 'schedule', 'clock', 'time', 'clock', 'clock-01'),
  copy: row('copy', 'copy', 'copy', 'content-copy', 'copy', 'copy', 'copy', 'copy-01'),
  eye: row('eye', 'eye', 'eye', 'visibility', 'eye', 'view', 'eye', 'eye'),
  file: row('file', 'file', 'document', 'draft', 'file-earmark', 'document-blank', 'empty-page', 'file-01'),
  'file-text': row('file-text', 'file-text', 'document-text', 'description', 'file-earmark-text', 'document', 'page', 'file-02'),
  'folder-open': row('folder-open', 'folder-open', 'folder-open', 'folder-open', 'folder2-open', 'folder-open', 'folder', 'folder-open'),
  hash: row('hash', 'hash', 'number-symbol', 'tag', 'hash', 'hashtag', 'hashtag', 'hashtag'),
  house: row('house', 'home', 'home', 'home', 'house', 'home', 'home-simple', 'home-01'),
  image: row('image', 'photo', 'image', 'image', 'image', 'image', 'media-image', 'image-01'),
  'image-plus': row('image-square', 'photo-plus', 'image-add', 'add-photo-alternate', 'image', 'image', 'add-media-image', 'image-add-01'),
  images: row('images', 'library-photo', 'image-multiple', 'photo-library', 'images', 'image-copy', 'media-image-list', 'album-02'),
  import: row('download-simple', 'file-import', 'arrow-import', 'download', 'box-arrow-in-down', 'document-import', 'import', 'file-import'),
  info: row('info', 'info-circle', 'info', 'info', 'info-circle', 'information', 'info-circle', 'information-circle'),
  'layout-grid': row('squares-four', 'layout-grid', 'grid', 'grid-view', 'grid', 'grid', 'view-grid', 'layout-grid'),
  'layout-template': row('layout', 'template', 'slide-layout', 'dashboard', 'layout-text-window-reverse', 'template', null, 'layout-03'),
  library: row('books', 'books', 'library', 'library-books', 'collection', 'notebook', 'book-stack', 'library'),
  link: row('link', 'link', 'link', 'link', 'link-45deg', 'link', 'link', 'link-01'),
  list: row('list-bullets', 'list', 'text-bullet-list-ltr', 'format-list-bulleted', 'list-ul', 'list-bulleted', 'list', 'left-to-right-list-bullet'),
  'list-ordered': row('list-numbers', 'list-numbers', 'text-number-list-ltr', 'format-list-numbered', 'list-ol', 'list-numbered', 'numbered-list-left', 'left-to-right-list-number'),
  minus: row('minus', 'minus', 'subtract', 'remove', 'dash-lg', 'subtract', 'minus', 'minus-sign'),
  moon: row('moon', 'moon', 'weather-moon', 'dark-mode', 'moon', 'moon', 'half-moon', 'moon-02'),
  'move-horizontal': row('arrows-horizontal', 'arrows-horizontal', 'arrow-autofit-width', 'arrow-range', 'arrows', 'arrows-horizontal', 'arrow-separate', 'arrow-horizontal'),
  palette: row('palette', 'palette', 'color', 'palette', 'palette', 'color-palette', 'palette', 'paint-board'),
  'panel-bottom': row('square-half-bottom', 'layout-bottombar', 'panel-bottom', 'dock-to-bottom', 'window-dock', 'open-panel-bottom', null, 'sidebar-bottom'),
  'panel-left': row('sidebar-simple', 'layout-sidebar', 'panel-left', 'dock-to-right', 'layout-sidebar', 'open-panel-left', 'layout-left', 'sidebar-left'),
  'panel-right': row('square-half', 'layout-sidebar-right', 'panel-right', 'dock-to-left', 'layout-sidebar-reverse', 'open-panel-right', 'layout-right', 'sidebar-right'),
  'panel-top': row('square-split-vertical', 'layout-navbar', 'document-header-footer', 'toolbar', 'window', 'open-panel-top', null, 'sidebar-top'),
  plus: row('plus', 'plus', 'add', 'add', 'plus-lg', 'add', 'plus', 'plus-sign'),
  'redo-2': row('arrow-u-up-right', 'arrow-forward-up', 'arrow-redo', 'redo', 'arrow-clockwise', 'redo', 'redo', 'redo-02'),
  replace: row('swap', 'replace', 'text-replace', 'find-replace', 'repeat', 'repeat', 'repeat', 'search-replace'),
  save: row('floppy-disk', 'device-floppy', 'save', 'save', 'floppy', 'save', 'floppy-disk', 'floppy-disk'),
  'scan-search': row('list-magnifying-glass', 'list-search', 'document-search', 'find-in-page', 'search', 'search-locate', 'doc-magnifying-glass', 'file-search'),
  scissors: row('scissors', 'scissors', 'cut', 'cut', 'scissors', 'cut', 'cut', 'scissors'),
  search: row('magnifying-glass', 'search', 'search', 'search', 'search', 'search', 'search', 'search-01'),
  'separator-horizontal': row('split-vertical', 'page-break', 'document-page-break', 'insert-page-break', 'file-break', 'page-break', 'horizontal-split', 'separator-horizontal'),
  settings: row('gear', 'settings', 'settings', 'settings', 'gear', 'settings', 'settings', 'settings-01'),
  sigma: row('sigma', 'sum', 'autosum', 'functions', null, 'sigma', 'sigma-function', 'summation-01'),
  'spell-check': row('text-a-underline', 'text-spellcheck', 'text-proofing-tools', 'spellcheck', 'spellcheck', 'spell-check', null, 'spell-check'),
  square: row('square', 'square', 'maximize', 'square', 'square', 'stop', 'square', 'square'),
  subscript: row('text-subscript', 'subscript', 'text-subscript', 'subscript', 'subscript', 'text-subscript', null, 'text-subscript'),
  sun: row('sun', 'sun', 'weather-sunny', 'light-mode', 'sun', 'sun', 'sun-light', 'sun-03'),
  superscript: row('text-superscript', 'superscript', 'text-superscript', 'superscript', 'superscript', 'text-superscript', null, 'text-superscript'),
  table: row('table', 'table', 'table', 'table', 'table', 'table', 'table', 'table'),
  'table-of-contents': row('list-dashes', 'list-tree', 'text-bullet-list-tree', 'toc', 'list-nested', 'table-of-contents', 'list-select', 'list-view'),
  'table-properties': row('list-bullets', 'table-options', 'table-settings', 'table-rows', 'card-list', 'data-table', 'table-rows', 'table-properties'),
  'text-align-center': row('text-align-center', 'align-center', 'text-align-center', 'format-align-center', 'text-center', 'text-align-center', 'align-center', 'text-align-center'),
  'text-align-justify': row('text-align-justify', 'align-justified', 'text-align-justify', 'format-align-justify', 'justify', 'text-align-justify', 'align-justify', 'text-align-justify-center'),
  'text-align-start': row('text-align-left', 'align-left', 'text-align-left', 'format-align-left', 'text-left', 'text-align-left', 'align-left', 'text-align-left'),
  'text-quote': row('quotes', 'blockquote', 'text-quote', 'format-quote', 'blockquote-left', 'quotes', 'quote', 'quote-down'),
  'trash-2': row('trash', 'trash', 'delete', 'delete', 'trash', 'trash-can', 'trash', 'delete-02'),
  'undo-2': row('arrow-u-up-left', 'arrow-back-up', 'arrow-undo', 'undo', 'arrow-counterclockwise', 'undo', 'undo', 'undo-02'),
  'whole-word': row('text-t', 'text-size', 'text-whole-word', 'match-word', 'fonts', 'string-text', 'text', 'text'),
  x: row('x', 'x', 'dismiss', 'close', 'x-lg', 'close', 'xmark', 'cancel-01'),
  'zoom-in': row('magnifying-glass-plus', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'search-add'),
  'zoom-out': row('magnifying-glass-minus', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'search-minus'),
} satisfies Record<string, Row>

export type IconName = keyof typeof NAMES

/** Phosphor Fill enferme les signes dans un carré plein, illisible en petit : ils gardent leur version grasse. */
export const SIGNS: ReadonlySet<string> = new Set<IconName>([
  ...(['a-large-small', 'case-sensitive', 'check', 'hash', 'link', 'list', 'list-ordered', 'minus', 'plus', 'sigma', 'spell-check'] as const),
  ...(['subscript', 'superscript', 'table-of-contents', 'table-properties', 'whole-word', 'x'] as const),
  ...(['text-align-center', 'text-align-justify', 'text-align-start'] as const),
])

/** Les séries proposées dans les réglages, par famille. */
export const ICON_SETS = [
  { id: 'lucide', label: 'Lucide', family: 'lucide' },
  { id: 'tabler', label: 'Tabler', family: 'tabler' },
  { id: 'iconoir', label: 'Iconoir', family: 'iconoir' },
  { id: 'hugeicons', label: 'Hugeicons', family: 'hugeicons' },
  { id: 'phosphor-light', label: 'Phosphor Light', family: 'ph', endings: ['-light'] },
  { id: 'phosphor', label: 'Phosphor', family: 'ph' },
  { id: 'phosphor-bold', label: 'Phosphor Bold', family: 'ph', endings: ['-bold'] },
  { id: 'phosphor-fill', label: 'Phosphor Fill', family: 'ph', endings: ['-fill'] },
  { id: 'phosphor-duotone', label: 'Phosphor Duotone', family: 'ph', endings: ['-duotone'] },
  { id: 'fluent', label: 'Fluent', family: 'fluent', endings: ['-20-regular'] },
  { id: 'fluent-filled', label: 'Fluent Filled', family: 'fluent', endings: ['-20-filled'] },
  { id: 'material', label: 'Material', family: 'material-symbols', endings: ['-outline', ''] },
  { id: 'material-rounded', label: 'Material Rounded', family: 'material-symbols', endings: ['-outline-rounded', '-rounded'] },
  { id: 'material-sharp', label: 'Material Sharp', family: 'material-symbols', endings: ['-outline-sharp', '-sharp'] },
  { id: 'bootstrap', label: 'Bootstrap', family: 'bi' },
  { id: 'carbon', label: 'Carbon', family: 'carbon' },
] as const satisfies {
  id: string
  label: string
  family: 'lucide' | (typeof FAMILIES)[number]
  /** Fin du nom des dessins. La première qui existe est retenue. */
  endings?: string[]
}[]

export type IconSet = (typeof ICON_SETS)[number]['id']
