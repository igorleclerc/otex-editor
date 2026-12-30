/**
 * L'interface nomme ses icônes comme Lucide. Chaque ligne donne leur équivalent dans les autres familles, dans
 * l'ordre de `FAMILIES`. Un nom absent (`null`) laisse le dessin de Lucide.
 * La construction de l'application lit ce fichier et n'emporte que ces icônes : voir `icons-plugin.ts`.
 */
export const FAMILIES = ['ph', 'tabler', 'fluent', 'material-symbols', 'bi', 'carbon', 'iconoir', 'hugeicons', 'solar', 'pixelarticons'] as const

type Row = Record<(typeof FAMILIES)[number], string | null>
const row = (...names: (string | null)[]) => Object.fromEntries(FAMILIES.map((family, at) => [family, names[at]])) as Row

export const NAMES = {
  'a-large-small': row('text-aa', 'letter-case', 'text-font-size', 'format-size', 'type', 'text-font', 'text-size', 'text-font', 'text-field', 'text-start-t'),
  'arrow-down': row('arrow-down', 'arrow-down', 'arrow-down', 'arrow-downward', 'arrow-down', 'arrow-down', 'arrow-down', 'arrow-down-02', 'arrow-down', 'arrow-down'),
  'arrow-down-to-line': row('arrow-line-down', 'arrow-bar-to-down', 'align-bottom', 'vertical-align-bottom', 'arrow-bar-down', 'down-to-bottom', 'align-bottom-box', 'arrow-down-to-line', 'arrow-down-to-line', 'arrow-bar-down'),
  'arrow-left': row('arrow-left', 'arrow-left', 'arrow-left', 'arrow-back', 'arrow-left', 'arrow-left', 'arrow-left', 'arrow-left-02', 'arrow-left', 'arrow-left'),
  'arrow-left-right': row('arrows-left-right', 'arrows-left-right', 'arrow-swap', 'swap-horiz', 'arrow-left-right', 'arrows-horizontal', 'data-transfer-both', 'arrow-left-right', 'transfer-horizontal', 'arrows-horizontal'),
  'arrow-left-to-line': row('arrow-line-left', 'arrow-bar-to-left', 'align-left', 'align-horizontal-left', 'arrow-bar-left', null, 'align-left-box', 'arrow-left-to-line', 'arrow-left-to-line', 'arrow-bar-left'),
  'arrow-right-to-line': row('arrow-line-right', 'arrow-bar-to-right', 'align-right', 'align-horizontal-right', 'arrow-bar-right', null, 'align-right-box', 'arrow-right-to-line', 'arrow-right-to-line', 'arrow-bar-right'),
  'arrow-up': row('arrow-up', 'arrow-up', 'arrow-up', 'arrow-upward', 'arrow-up', 'arrow-up', 'arrow-up', 'arrow-up-02', 'arrow-up', 'arrow-up'),
  'arrow-up-to-line': row('arrow-line-up', 'arrow-bar-to-up', 'align-top', 'vertical-align-top', 'arrow-bar-up', 'up-to-top', 'align-top-box', 'arrow-up-to-line', 'arrow-up-to-line', 'arrow-bar-up'),
  'book-marked': row('book-bookmark', 'book-2', 'book', 'book', 'journal-bookmark', 'book', 'bookmark-book', 'book-bookmark-01', 'book-bookmark', 'book-open'),
  'case-sensitive': row('text-aa', 'letter-case', 'text-case-title', 'match-case', 'type', 'text-font', 'font-size', 'text-font', 'text-field', 'text-start-a'),
  check: row('check', 'check', 'checkmark', 'check', 'check-lg', 'checkmark', 'check', 'tick-02', 'check', 'check'),
  'chevron-down': row('caret-down', 'chevron-down', 'chevron-down', 'keyboard-arrow-down', 'chevron-down', 'chevron-down', 'nav-arrow-down', 'arrow-down-01', 'alt-arrow-down', 'chevron-down'),
  'chevrons-left': row('caret-double-left', 'chevrons-left', 'chevron-double-left', 'keyboard-double-arrow-left', 'chevron-double-left', 'double-chevron-left', 'fast-arrow-left', 'arrow-left-double', 'double-alt-arrow-left', 'chevron-left-2'),
  'clipboard-paste': row('clipboard-text', 'clipboard-text', 'clipboard-paste', 'content-paste', 'clipboard', 'paste', 'paste-clipboard', 'clipboard-paste', 'clipboard-paste', 'clipboard'),
  clock: row('clock', 'clock', 'clock', 'schedule', 'clock', 'time', 'clock', 'clock-01', 'clock-circle', 'clock'),
  copy: row('copy', 'copy', 'copy', 'content-copy', 'copy', 'copy', 'copy', 'copy-01', 'copy', 'copy'),
  ellipsis: row('dots-three', 'dots', 'more-horizontal', 'more-horiz', 'three-dots', 'overflow-menu-horizontal', 'more-horiz', 'more-horizontal', 'menu-dots', 'more-horizontal'),
  eye: row('eye', 'eye', 'eye', 'visibility', 'eye', 'view', 'eye', 'eye', 'eye', 'eye'),
  file: row('file', 'file', 'document', 'draft', 'file-earmark', 'document-blank', 'empty-page', 'file-01', 'file', 'file'),
  'file-text': row('file-text', 'file-text', 'document-text', 'description', 'file-earmark-text', 'document', 'page', 'file-02', 'file-text', 'file-text'),
  'folder-open': row('folder-open', 'folder-open', 'folder-open', 'folder-open', 'folder2-open', 'folder-open', 'folder', 'folder-open', 'folder-open', 'folder'),
  hash: row('hash', 'hash', 'number-symbol', 'tag', 'hash', 'hashtag', 'hashtag', 'hashtag', 'hashtag', 'hash'),
  house: row('house', 'home', 'home', 'home', 'house', 'home', 'home-simple', 'home-01', 'home-2', 'home'),
  image: row('image', 'photo', 'image', 'image', 'image', 'image', 'media-image', 'image-01', 'gallery', 'image'),
  'image-plus': row('image-square', 'photo-plus', 'image-add', 'add-photo-alternate', 'image', 'image', 'add-media-image', 'image-add-01', 'gallery-add', 'image-new'),
  images: row('images', 'library-photo', 'image-multiple', 'photo-library', 'images', 'image-copy', 'media-image-list', 'album-02', 'gallery-wide', 'images'),
  import: row('download-simple', 'file-import', 'arrow-import', 'download', 'box-arrow-in-down', 'document-import', 'import', 'file-import', 'import', 'download'),
  info: row('info', 'info-circle', 'info', 'info', 'info-circle', 'information', 'info-circle', 'information-circle', 'info-circle', 'info-box'),
  'layout-grid': row('squares-four', 'layout-grid', 'grid', 'grid-view', 'grid', 'grid', 'view-grid', 'layout-grid', 'widget', 'grid-2x2-2'),
  'layout-template': row('layout', 'template', 'slide-layout', 'dashboard', 'layout-text-window-reverse', 'template', null, 'layout-03', 'widget-6', 'layout'),
  library: row('books', 'books', 'library', 'library-books', 'collection', 'notebook', 'book-stack', 'library', 'library', 'library'),
  link: row('link', 'link', 'link', 'link', 'link-45deg', 'link', 'link', 'link-01', 'link', 'link'),
  list: row('list-bullets', 'list', 'text-bullet-list-ltr', 'format-list-bulleted', 'list-ul', 'list-bulleted', 'list', 'left-to-right-list-bullet', 'list', 'bulletlist'),
  'list-ordered': row('list-numbers', 'list-numbers', 'text-number-list-ltr', 'format-list-numbered', 'list-ol', 'list-numbered', 'numbered-list-left', 'left-to-right-list-number', 'list-ordered', null),
  minus: row('minus', 'minus', 'subtract', 'remove', 'dash-lg', 'subtract', 'minus', 'minus-sign', 'minus', 'minus'),
  moon: row('moon', 'moon', 'weather-moon', 'dark-mode', 'moon', 'moon', 'half-moon', 'moon-02', 'moon', 'moon'),
  'move-horizontal': row('arrows-horizontal', 'arrows-horizontal', 'arrow-autofit-width', 'arrow-range', 'arrows', 'arrows-horizontal', 'arrow-separate', 'arrow-horizontal', 'move-horizontal', 'arrows-horizontal'),
  palette: row('palette', 'palette', 'color', 'palette', 'palette', 'color-palette', 'palette', 'paint-board', 'palette', 'colors-swatch'),
  'panel-bottom': row('square-half-bottom', 'layout-bottombar', 'panel-bottom', 'dock-to-bottom', 'window-dock', 'open-panel-bottom', null, 'sidebar-bottom', 'panel-bottom', null),
  'panel-left': row('sidebar-simple', 'layout-sidebar', 'panel-left', 'dock-to-right', 'layout-sidebar', 'open-panel-left', 'layout-left', 'sidebar-left', 'panel-left', null),
  'panel-right': row('square-half', 'layout-sidebar-right', 'panel-right', 'dock-to-left', 'layout-sidebar-reverse', 'open-panel-right', 'layout-right', 'sidebar-right', 'panel-right', null),
  'panel-top': row('square-split-vertical', 'layout-navbar', 'document-header-footer', 'toolbar', 'window', 'open-panel-top', null, 'sidebar-top', 'panel-top', null),
  plus: row('plus', 'plus', 'add', 'add', 'plus-lg', 'add', 'plus', 'plus-sign', 'add', 'plus'),
  printer: row('printer', 'printer', 'print', 'print', 'printer', 'printer', 'printer', 'printer', 'printer', 'printer'),
  'redo-2': row('arrow-u-up-right', 'arrow-forward-up', 'arrow-redo', 'redo', 'arrow-clockwise', 'redo', 'redo', 'redo-02', 'undo-right', 'redo'),
  replace: row('swap', 'replace', 'text-replace', 'find-replace', 'repeat', 'repeat', 'repeat', 'search-replace', 'refresh', 'repeat'),
  save: row('floppy-disk', 'device-floppy', 'save', 'save', 'floppy', 'save', 'floppy-disk', 'floppy-disk', 'diskette', 'save'),
  'scan-search': row('list-magnifying-glass', 'list-search', 'document-search', 'find-in-page', 'search', 'search-locate', 'doc-magnifying-glass', 'file-search', 'object-scan', 'search'),
  scissors: row('scissors', 'scissors', 'cut', 'cut', 'scissors', 'cut', 'cut', 'scissors', 'scissors', 'scissors'),
  search: row('magnifying-glass', 'search', 'search', 'search', 'search', 'search', 'search', 'search-01', 'magnifier', 'search'),
  'separator-horizontal': row('split-vertical', 'page-break', 'document-page-break', 'insert-page-break', 'file-break', 'page-break', 'horizontal-split', 'separator-horizontal', 'separator-horizontal', null),
  settings: row('gear', 'settings', 'settings', 'settings', 'gear', 'settings', 'settings', 'settings-01', 'settings', 'settings-cog'),
  sigma: row('sigma', 'sum', 'autosum', 'functions', null, 'sigma', 'sigma-function', 'summation-01', null, null),
  'spell-check': row('text-a-underline', 'text-spellcheck', 'text-proofing-tools', 'spellcheck', 'spellcheck', 'spell-check', null, 'spell-check', null, null),
  square: row('square', 'square', 'maximize', 'square', 'square', 'stop', 'square', 'square', 'stop', 'square'),
  subscript: row('text-subscript', 'subscript', 'text-subscript', 'subscript', 'subscript', 'text-subscript', null, 'text-subscript', null, null),
  sun: row('sun', 'sun', 'weather-sunny', 'light-mode', 'sun', 'sun', 'sun-light', 'sun-03', 'sun-2', 'sun'),
  superscript: row('text-superscript', 'superscript', 'text-superscript', 'superscript', 'superscript', 'text-superscript', null, 'text-superscript', null, null),
  table: row('table', 'table', 'table', 'table', 'table', 'table', 'table', 'table', 'table', 'grid-3x3'),
  'table-of-contents': row('list-dashes', 'list-tree', 'text-bullet-list-tree', 'toc', 'list-nested', 'table-of-contents', 'list-select', 'list-view', 'list-down', null),
  'table-properties': row('list-bullets', 'table-options', 'table-settings', 'table-rows', 'card-list', 'data-table', 'table-rows', 'table-properties', 'table-properties', 'list-box'),
  'text-align-center': row('text-align-center', 'align-center', 'text-align-center', 'format-align-center', 'text-center', 'text-align-center', 'align-center', 'text-align-center', null, 'text-align-center'),
  'text-align-justify': row('text-align-justify', 'align-justified', 'text-align-justify', 'format-align-justify', 'justify', 'text-align-justify', 'align-justify', 'text-align-justify-center', null, 'text-align-justify'),
  'text-align-start': row('text-align-left', 'align-left', 'text-align-left', 'format-align-left', 'text-left', 'text-align-left', 'align-left', 'text-align-left', null, 'text-align-left'),
  'text-quote': row('quotes', 'blockquote', 'text-quote', 'format-quote', 'blockquote-left', 'quotes', 'quote', 'quote-down', 'quote', 'quote-text-inline'),
  'trash-2': row('trash', 'trash', 'delete', 'delete', 'trash', 'trash-can', 'trash', 'delete-02', 'trash-bin-trash', 'trash'),
  'undo-2': row('arrow-u-up-left', 'arrow-back-up', 'arrow-undo', 'undo', 'arrow-counterclockwise', 'undo', 'undo', 'undo-02', 'undo-left', 'undo'),
  'whole-word': row('text-t', 'text-size', 'text-whole-word', 'match-word', 'fonts', 'string-text', 'text', 'text', 'text-selection', 'text-wrap'),
  x: row('x', 'x', 'dismiss', 'close', 'x-lg', 'close', 'xmark', 'cancel-01', 'close', 'x'),
  'zoom-in': row('magnifying-glass-plus', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'zoom-in', 'search-add', 'magnifier-zoom-in', 'zoom-in'),
  'zoom-out': row('magnifying-glass-minus', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'zoom-out', 'search-minus', 'magnifier-zoom-out', 'zoom-out'),
} satisfies Record<string, Row>

export type IconName = keyof typeof NAMES

/** Ces deux familles emploient les noms de Lucide, sauf ceux-ci. */
export const LIKE_LUCIDE = {
  vadivam: { 'book-marked': 'book-bookmark', 'trash-2': 'trash' },
  sticker: {
    'arrow-up-to-line': 'arrow-up',
    'clipboard-paste': 'paste',
    ellipsis: 'more-horizontal',
    house: 'home',
    import: 'file-input',
    info: 'info-circle',
    'move-horizontal': 'arrow-left-right',
    'panel-left': 'sidebar',
    'redo-2': 'redo',
    'separator-horizontal': 'split',
    'table-properties': 'list',
    'text-align-center': 'align-center',
    'text-align-justify': 'align-justify',
    'text-align-start': 'align-left',
    'text-quote': 'quote',
    'undo-2': 'undo',
    'whole-word': 'type',
    x: 'close',
  },
} satisfies Record<string, Partial<Record<IconName, string>>>

/** Les séries se choisissent d'après leur allure. */
export const LOOKS = { line: 'Au trait', filled: 'Pleines', duotone: 'Deux tons', playful: 'Fantaisie' } as const

/** Montrés en tout petit, sur les menus et la fenêtre : en couleurs ou pleins, on ne les reconnaît plus. Certaines séries les prennent dans Lucide. */
export const TINY: ReadonlySet<string> = new Set<IconName>(['chevron-down', 'chevrons-left', 'ellipsis', 'minus', 'plus', 'square', 'x'])

/** Phosphor Fill enferme les signes dans un carré plein, illisible en petit : ils gardent leur version grasse. */
export const SIGNS: ReadonlySet<string> = new Set<IconName>([
  ...(['a-large-small', 'case-sensitive', 'check', 'hash', 'link', 'list', 'list-ordered', 'minus', 'plus', 'sigma', 'spell-check'] as const),
  ...(['subscript', 'superscript', 'table-of-contents', 'table-properties', 'whole-word', 'x'] as const),
  ...(['text-align-center', 'text-align-justify', 'text-align-start'] as const),
])

/** Les séries proposées dans les réglages, par famille. */
export const ICON_SETS = [
  { id: 'lucide', label: 'Lucide', family: 'lucide', look: 'line' },
  { id: 'tabler', label: 'Tabler', family: 'tabler', look: 'line' },
  { id: 'iconoir', label: 'Iconoir', family: 'iconoir', look: 'line' },
  { id: 'hugeicons', label: 'Hugeicons', family: 'hugeicons', look: 'line' },
  { id: 'phosphor-light', label: 'Phosphor Light', family: 'ph', look: 'line', endings: ['-light'] },
  { id: 'phosphor', label: 'Phosphor', family: 'ph', look: 'line' },
  { id: 'phosphor-bold', label: 'Phosphor Bold', family: 'ph', look: 'line', endings: ['-bold'] },
  { id: 'phosphor-fill', label: 'Phosphor Fill', family: 'ph', look: 'filled', endings: ['-fill'] },
  { id: 'phosphor-duotone', label: 'Phosphor Duotone', family: 'ph', look: 'duotone', endings: ['-duotone'] },
  { id: 'fluent', label: 'Fluent', family: 'fluent', look: 'line', endings: ['-20-regular'] },
  { id: 'fluent-filled', label: 'Fluent Filled', family: 'fluent', look: 'filled', endings: ['-20-filled'] },
  { id: 'material', label: 'Material', family: 'material-symbols', look: 'line', endings: ['-outline', ''] },
  { id: 'material-rounded', label: 'Material Rounded', family: 'material-symbols', look: 'line', endings: ['-outline-rounded', '-rounded'] },
  { id: 'material-sharp', label: 'Material Sharp', family: 'material-symbols', look: 'line', endings: ['-outline-sharp', '-sharp'] },
  { id: 'bootstrap', label: 'Bootstrap', family: 'bi', look: 'line' },
  { id: 'carbon', label: 'Carbon', family: 'carbon', look: 'line' },
  { id: 'solar', label: 'Solar', family: 'solar', look: 'line', endings: ['-linear'] },
  { id: 'solar-broken', label: 'Solar Broken', family: 'solar', look: 'line', endings: ['-broken'] },
  { id: 'vadivam', label: 'Vadivam', family: 'vadivam', look: 'line' },
  { id: 'solar-bold', label: 'Solar Bold', family: 'solar', look: 'filled', endings: ['-bold'], hasPlainSigns: true },
  { id: 'solar-line-duotone', label: 'Solar Line Duotone', family: 'solar', look: 'duotone', endings: ['-line-duotone'], hasPlainSigns: true },
  { id: 'solar-bold-duotone', label: 'Solar Bold Duotone', family: 'solar', look: 'duotone', endings: ['-bold-duotone'], hasPlainSigns: true },
  { id: 'pixelarticons', label: 'Pixelarticons', family: 'pixelarticons', look: 'playful' },
  { id: 'sticker', label: 'Sticker', family: 'sticker', look: 'playful', hasPlainSigns: true },
] as const satisfies {
  id: string
  label: string
  family: 'lucide' | (typeof FAMILIES)[number] | keyof typeof LIKE_LUCIDE
  look: keyof typeof LOOKS
  /** Fin du nom des dessins. La première qui existe est retenue. */
  endings?: string[]
  /** Les signes de `TINY` viennent de Lucide. */
  hasPlainSigns?: true
}[]

export type IconSet = (typeof ICON_SETS)[number]['id']
