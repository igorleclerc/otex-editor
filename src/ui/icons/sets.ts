/**
 * Les bibliothèques d'icônes au choix de l'utilisateur. Chacune est libre : Lucide (ISC), Phosphor (MIT) et
 * Tabler (MIT). L'interface nomme ses icônes comme Lucide ; `NAMES` donne leur équivalent ailleurs.
 */
export type IconSet = 'lucide' | 'phosphor' | 'phosphor-duotone' | 'tabler'

export const ICON_SETS: { id: IconSet; label: string }[] = [
  { id: 'lucide', label: 'Lucide' },
  { id: 'phosphor', label: 'Phosphor' },
  { id: 'phosphor-duotone', label: 'Phosphor Duotone' },
  { id: 'tabler', label: 'Tabler' },
]

/** Nom chez Lucide, puis chez Phosphor et chez Tabler. */
const NAMES = {
  'a-large-small': ['text-aa', 'letter-case'],
  'arrow-down': ['arrow-down', 'arrow-down'],
  'arrow-down-to-line': ['arrow-line-down', 'arrow-bar-to-down'],
  'arrow-left': ['arrow-left', 'arrow-left'],
  'arrow-left-right': ['arrows-left-right', 'arrows-left-right'],
  'arrow-left-to-line': ['arrow-line-left', 'arrow-bar-to-left'],
  'arrow-right-to-line': ['arrow-line-right', 'arrow-bar-to-right'],
  'arrow-up': ['arrow-up', 'arrow-up'],
  'arrow-up-to-line': ['arrow-line-up', 'arrow-bar-to-up'],
  'book-marked': ['book-bookmark', 'book-2'],
  'case-sensitive': ['text-aa', 'letter-case'],
  check: ['check', 'check'],
  'chevron-down': ['caret-down', 'chevron-down'],
  'chevrons-left': ['caret-double-left', 'chevrons-left'],
  'clipboard-paste': ['clipboard-text', 'clipboard-text'],
  clock: ['clock', 'clock'],
  copy: ['copy', 'copy'],
  eye: ['eye', 'eye'],
  file: ['file', 'file'],
  'file-text': ['file-text', 'file-text'],
  'folder-open': ['folder-open', 'folder-open'],
  hash: ['hash', 'hash'],
  house: ['house', 'home'],
  image: ['image', 'photo'],
  'image-plus': ['image-square', 'photo-plus'],
  images: ['images', 'library-photo'],
  import: ['download-simple', 'file-import'],
  'layout-template': ['layout', 'template'],
  library: ['books', 'books'],
  link: ['link', 'link'],
  list: ['list-bullets', 'list'],
  'list-ordered': ['list-numbers', 'list-numbers'],
  minus: ['minus', 'minus'],
  moon: ['moon', 'moon'],
  'move-horizontal': ['arrows-horizontal', 'arrows-horizontal'],
  'panel-bottom': ['square-half-bottom', 'layout-bottombar'],
  'panel-left': ['sidebar-simple', 'layout-sidebar'],
  'panel-right': ['square-half', 'layout-sidebar-right'],
  'panel-top': ['square-split-vertical', 'layout-navbar'],
  plus: ['plus', 'plus'],
  'redo-2': ['arrow-u-up-right', 'arrow-forward-up'],
  replace: ['swap', 'replace'],
  save: ['floppy-disk', 'device-floppy'],
  'scan-search': ['list-magnifying-glass', 'list-search'],
  scissors: ['scissors', 'scissors'],
  search: ['magnifying-glass', 'search'],
  'separator-horizontal': ['split-vertical', 'page-break'],
  settings: ['gear', 'settings'],
  sigma: ['sigma', 'sum'],
  square: ['square', 'square'],
  subscript: ['text-subscript', 'subscript'],
  sun: ['sun', 'sun'],
  superscript: ['text-superscript', 'superscript'],
  table: ['table', 'table'],
  'table-of-contents': ['list-dashes', 'list-tree'],
  'table-properties': ['list-bullets', 'table-options'],
  'text-align-center': ['text-align-center', 'align-center'],
  'text-align-justify': ['text-align-justify', 'align-justified'],
  'text-align-start': ['text-align-left', 'align-left'],
  'text-quote': ['quotes', 'blockquote'],
  'trash-2': ['trash', 'trash'],
  'undo-2': ['arrow-u-up-left', 'arrow-back-up'],
  'whole-word': ['text-t', 'text-size'],
  x: ['x', 'x'],
  'zoom-in': ['magnifying-glass-plus', 'zoom-in'],
  'zoom-out': ['magnifying-glass-minus', 'zoom-out'],
} satisfies Record<string, [phosphor: string, tabler: string]>

export type IconName = keyof typeof NAMES

// Vite exige des motifs écrits en toutes lettres : seules les icônes employées entrent dans l'application.
const FILES: Record<IconSet, Record<string, string>> = {
  lucide: import.meta.glob(
    '/node_modules/lucide-static/icons/{a-large-small,arrow-down,arrow-down-to-line,arrow-left,arrow-left-right,arrow-left-to-line,arrow-right-to-line,arrow-up,arrow-up-to-line,book-marked,case-sensitive,check,chevron-down,chevrons-left,clipboard-paste,clock,copy,eye,file,file-text,folder-open,hash,house,image,image-plus,images,import,layout-template,library,link,list,list-ordered,minus,moon,move-horizontal,panel-bottom,panel-left,panel-right,panel-top,plus,redo-2,replace,save,scan-search,scissors,search,separator-horizontal,settings,sigma,square,subscript,sun,superscript,table,table-of-contents,table-properties,text-align-center,text-align-justify,text-align-start,text-quote,trash-2,undo-2,whole-word,x,zoom-in,zoom-out}.svg',
    { query: '?raw', import: 'default', eager: true },
  ),
  phosphor: import.meta.glob(
    '/node_modules/@phosphor-icons/core/assets/regular/{arrow-down,arrow-left,arrow-line-down,arrow-line-left,arrow-line-right,arrow-line-up,arrow-u-up-left,arrow-u-up-right,arrow-up,arrows-horizontal,arrows-left-right,book-bookmark,books,caret-double-left,caret-down,check,clipboard-text,clock,copy,download-simple,eye,file,file-text,floppy-disk,folder-open,gear,hash,house,image,image-square,images,layout,link,list-bullets,list-dashes,list-magnifying-glass,list-numbers,magnifying-glass,magnifying-glass-minus,magnifying-glass-plus,minus,moon,plus,quotes,scissors,sidebar-simple,sigma,split-vertical,square,square-half,square-half-bottom,square-split-vertical,sun,swap,table,text-aa,text-align-center,text-align-justify,text-align-left,text-subscript,text-superscript,text-t,trash,x}.svg',
    { query: '?raw', import: 'default', eager: true },
  ),
  'phosphor-duotone': import.meta.glob(
    '/node_modules/@phosphor-icons/core/assets/duotone/{arrow-down,arrow-left,arrow-line-down,arrow-line-left,arrow-line-right,arrow-line-up,arrow-u-up-left,arrow-u-up-right,arrow-up,arrows-horizontal,arrows-left-right,book-bookmark,books,caret-double-left,caret-down,check,clipboard-text,clock,copy,download-simple,eye,file,file-text,floppy-disk,folder-open,gear,hash,house,image,image-square,images,layout,link,list-bullets,list-dashes,list-magnifying-glass,list-numbers,magnifying-glass,magnifying-glass-minus,magnifying-glass-plus,minus,moon,plus,quotes,scissors,sidebar-simple,sigma,split-vertical,square,square-half,square-half-bottom,square-split-vertical,sun,swap,table,text-aa,text-align-center,text-align-justify,text-align-left,text-subscript,text-superscript,text-t,trash,x}-duotone.svg',
    { query: '?raw', import: 'default', eager: true },
  ),
  tabler: import.meta.glob(
    '/node_modules/@tabler/icons/icons/outline/{align-center,align-justified,align-left,arrow-back-up,arrow-bar-to-down,arrow-bar-to-left,arrow-bar-to-right,arrow-bar-to-up,arrow-down,arrow-forward-up,arrow-left,arrow-up,arrows-horizontal,arrows-left-right,blockquote,book-2,books,check,chevron-down,chevrons-left,clipboard-text,clock,copy,device-floppy,eye,file,file-import,file-text,folder-open,hash,home,layout-bottombar,layout-navbar,layout-sidebar,layout-sidebar-right,letter-case,library-photo,link,list,list-numbers,list-search,list-tree,minus,moon,page-break,photo,photo-plus,plus,replace,scissors,search,settings,square,subscript,sum,sun,superscript,table,table-options,template,text-size,trash,x,zoom-in,zoom-out}.svg',
    { query: '?raw', import: 'default', eager: true },
  ),
}

/** Le dessin de chaque icône, sans la balise `svg` qui l'entoure. */
const DRAWINGS = Object.fromEntries(
  Object.entries(FILES).map(([set, files]) => [
    set,
    new Map(
      Object.entries(files).map(([path, svg]) => [
        path.split('/').at(-1)!.replace(/(-duotone)?\.svg$/, ''),
        svg.replace(/^.*?<svg[^>]*>|<\/svg>\s*$/gs, ''),
      ]),
    ),
  ]),
) as Record<IconSet, Map<string, string>>

export function drawingOf(name: IconName, set: IconSet): string {
  const other = set === 'lucide' ? name : NAMES[name][set === 'tabler' ? 1 : 0]
  return DRAWINGS[set].get(other) ?? DRAWINGS.lucide.get(name)!
}
