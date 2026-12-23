import type { Language } from '../i18n/translate'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { untrack } from 'svelte'
import { toggleMark } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { dialog } from '../state/dialog.svelte'
import { equationEditor } from '../state/equation.svelte'
import { crossReference } from '../state/cross-reference.svelte'
import { linkDialog } from '../state/link.svelte'
import { settings } from '../state/settings.svelte'
import { spelling } from '../state/spelling.svelte'
import { bibliography } from '../state/bibliography.svelte'
import type { Bands } from './bands'
import { activeCitation, countCitations, isBibliographySelected } from './citation'
import { activeAlign, activeFont, activeFontSize, activeList, activeStyle, isMarkActive } from './commands'
import { activeContents } from './contents'
import { activeCrossReference } from './cross-reference'
import { activeEquation, placeEquation, type EquationDraft } from './equation'
import { activeFigure, insertImageFiles, setFigure } from './figure'
import { activeFootnote, findClicksInNotes } from './footnote'
import { columnsAt } from './figure-row'
import type { LatexSettings } from './from-tex'
import { showLatex, type DrawingResult } from './latex-preview'
import { pickImages, readImage } from './image'
import { activeLink, linkDraft, pasteUrl, placeLink } from './link'
import { countAll, countWords, documentTitle, getNumbers, getOutline } from './outline'
import { pageAt, type Layout } from './pagination'
import { hasWholeParts } from './parts'
import { createPlugins } from './plugins'
import { emptyDocument } from './sample'
import { checkAgain, mistakeAt, type Mistake } from './spelling'
import { currentMatch, matchesOf, selectedText } from './search'
import type { PageLayout } from './page-layout'
import { schema, type EquationAlign, type SideAlign, type MarkName, type TableBorders } from './schema'
import { sheetOf, type SheetSettings } from './sheet'
import type { CitationStyle, Source } from './sources'
import type { TitlePage } from './title-page'
import { texRefusal } from './to-tex'
import { activeCellAlign, activeTable } from './table'
import { messageOf } from '../state/error'
import type { FontId } from './typography'

interface FigureState {
  width: number
  align: SideAlign
  numbered: boolean
  /** Nombre d'images sur la même ligne. */
  columns: number
}

interface TableState {
  width: number
  borders: TableBorders
  header: boolean
  numbered: boolean
  /** `null` quand le curseur n'est pas dans une cellule. */
  cellAlign: SideAlign | null
}

interface EquationState {
  /** Sur sa propre ligne, et non dans une phrase. */
  display: boolean
  align: EquationAlign
  numbered: boolean
}

async function showImageError(message: string) {
  await dialog.notify("L'image n'a pas été insérée", message)
  editor.focus()
}

interface ClipboardContents {
  html?: string | null
  text?: string | null
  /** Une image PNG, en base64. */
  image?: string | null
}

async function readClipboard(): Promise<ClipboardContents> {
  return isTauri() ? invoke<ClipboardContents>('read_clipboard') : { text: await navigator.clipboard.readText() }
}

/** Le premier texte à écrire. Un bloc LaTeX au début du document montrerait son code au lieu de son aperçu. */
function firstCursor(doc: Node) {
  let start: number | null = null
  doc.forEach((node, pos) => {
    if (node.isTextblock && node.type !== schema.nodes.latex_block) start ??= pos + 1
  })
  return start === null ? undefined : TextSelection.create(doc, start)
}

/**
 * Relie ProseMirror à l'interface. ProseMirror garde le document ; le ruban, le plan et
 * les panneaux lisent les valeurs dérivées et agissent par `run`.
 */
class Editor {
  /** Nombre de pages à l'écran et page où se trouve le curseur. */
  layout = $state.raw<Layout>({ pages: 1, page: 1 })
  #state = $state.raw(
    EditorState.create({
      doc: emptyDocument,
      plugins: createPlugins({
        onLayout: (layout) => (this.layout = layout),
        onError: showImageError,
        onEditEquation: () => this.editEquation(),
        onOpenSource: (key) => bibliography.open(key),
        onGoTo: (pos) => this.goTo(pos),
        onEditCrossReference: () => crossReference.open(),
        onOpenLink: (href) => this.openLink(href),
        // Chargé à part : ce module a lui-même besoin de l'éditeur.
        onDrawLatex: async (sketches) => (await import('../state/latex-previews')).drawLatex(sketches),
        speller: {
          language: ({ doc }) => (settings.spelling ? doc.attrs.language : null),
          check: spelling.check,
        },
      }),
    }),
  )
  #view: EditorView | null = null
  /** Le document vient d'un fichier `.tex`, qui ne sait pas garder tous les réglages. */
  isTex = $state(false)
  #doc = $derived(this.#state.doc)

  /** Le document tel qu'il a été enregistré ou ouvert pour la dernière fois. */
  #saved = $state.raw(emptyDocument)
  readonly modified = $derived(!this.#doc.eq(this.#saved))

  /** `null` si le document n'a pas de page de garde. */
  readonly titlePage = $derived(this.#doc.attrs.titlePage as TitlePage | null)
  readonly outline = $derived(getOutline(this.#doc))
  readonly title = $derived(documentTitle(this.#doc))
  readonly words = $derived(countWords(this.#doc))
  readonly style = $derived(activeStyle(this.#state))
  readonly list = $derived(activeList(this.#state))
  readonly align = $derived(activeAlign(this.#state))
  readonly font = $derived(activeFont(this.#state))
  readonly fontSize = $derived(activeFontSize(this.#state))
  /** Réglages de tout le document. */
  readonly language = $derived(this.#doc.attrs.language as Language)
  readonly settings = $derived(this.#doc.attrs as { font: FontId; fontSize: number; lineSpacing: number; citationStyle: CitationStyle; template: string | null; sheet: SheetSettings; bands: Bands })
  /** Les dimensions d'une feuille, à 100 %. */
  readonly sheet = $derived(sheetOf(this.#doc.attrs))
  /** Le titre où se trouve le curseur : `null` hors d'un titre. */
  readonly heading = $derived.by(() => {
    const { parent } = this.#state.selection.$from
    return parent.type.name === 'heading' ? { numbered: parent.attrs.numbered as boolean } : null
  })
  readonly figure = $derived.by((): FigureState | null => {
    const figure = activeFigure(this.#state)
    if (!figure) return null
    const { width, align, numbered } = figure.node.attrs
    return { width, align, numbered, columns: columnsAt(this.#state, figure.pos) }
  })
  readonly table = $derived.by((): TableState | null => {
    const table = activeTable(this.#state)
    if (!table) return null
    const { width, borders, header, numbered } = table.node.attrs
    return { width, borders, header, numbered, cellAlign: activeCellAlign(this.#state) }
  })
  readonly equation = $derived.by((): EquationState | null => {
    const equation = activeEquation(this.#state)
    if (!equation) return null
    const { align, numbered } = equation.node.attrs
    return { display: equation.node.type.name === 'equation', align, numbered }
  })
  /** Le curseur est dans une note de bas de page. */
  readonly inFootnote = $derived(!!activeFootnote(this.#state))
  /** Les sources de la citation sélectionnée. */
  readonly citation = $derived(activeCitation(this.#state)?.items ?? null)
  readonly inBibliography = $derived(isBibliographySelected(this.#state))
  /** La table des matières ou la liste sélectionnée. */
  readonly contents = $derived(activeContents(this.#state))
  /** Le renvoi sélectionné. */
  readonly crossReference = $derived(activeCrossReference(this.#state))
  /** Le lien où se trouve la sélection. */
  readonly link = $derived(activeLink(this.#state))
  /** Les résultats de la recherche en cours, et le rang de celui qui est sélectionné, ou -1. */
  readonly matches = $derived(matchesOf(this.#state))
  readonly match = $derived(currentMatch(this.#state))
  /** Le texte sélectionné, s'il tient dans un paragraphe. */
  readonly selectedText = $derived(selectedText(this.#state))
  readonly hasSelection = $derived(!this.#state.selection.empty)
  readonly selectionStart = $derived(this.#state.selection.from)
  readonly sources = $derived(this.#doc.attrs.sources as Source[])
  readonly citationCounts = $derived(countCitations(this.#doc))
  /** Position du titre de la section courante, pour le plan. */
  readonly currentSection = $derived.by(() => {
    const { from } = this.#state.selection
    return this.outline.findLast((item) => item.pos <= from)?.pos
  })

  /** À lire seulement au moment de les montrer : tout le document est parcouru. */
  get statistics() {
    return countAll(this.#doc)
  }

  mount(place: HTMLElement) {
    const view = new EditorView(place, {
      // Sans `untrack`, chaque frappe recréerait la vue et ferait perdre le focus.
      state: untrack(() => this.#state),
      attributes: { 'aria-label': 'Document', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'false' },
      dispatchTransaction: (tr) => {
        const refusal = this.isTex ? texRefusal(tr.steps) : null
        if (refusal) {
          void dialog.notify('Réglage indisponible', refusal)
          return
        }
        const next = view.state.apply(tr)
        if (this.isTex && tr.docChanged && !hasWholeParts(next.doc)) {
          // Effacer au bord d'un chapitre ne fait rien ; une sélection, elle, mérite une explication.
          if (!view.state.selection.empty) void dialog.notify('Modification impossible', "Cette sélection va d'un fichier à un autre. Modifiez le texte de chaque fichier séparément.")
          return
        }
        this.#state = next
        view.updateState(next)
      },
    })
    findClicksInNotes(view)
    this.#view = view
    return () => {
      view.destroy()
      this.#view = null
    }
  }

  get document() {
    return this.#state.doc
  }

  /** Remplace le document. L'historique repart de zéro. */
  load(doc: Node, isTex = false, latex?: LatexSettings, drawings: ReadonlyMap<string, DrawingResult> = new Map()) {
    this.isTex = isTex
    const state = EditorState.create({ doc, plugins: this.#state.plugins, selection: firstCursor(doc) })
    this.#state = latex ? showLatex(state, latex, drawings) : state
    this.#saved = doc
    this.#view?.updateState(this.#state)
    this.#view?.dom.closest('main')?.scrollTo(0, 0)
  }

  /** Reprend les mesures faites par LaTeX. Le fichier n'est pas modifié pour autant. */
  applyLayout(layout: PageLayout) {
    const tr = this.#state.tr.setDocAttribute('layout', layout).setMeta('addToHistory', false)
    const isSaved = this.#saved === this.#state.doc
    this.#state = this.#state.apply(tr)
    const { type, attrs, content } = this.#saved
    this.#saved = isSaved ? this.#state.doc : type.create({ ...attrs, layout }, content)
    this.#view?.updateState(this.#state)
  }

  /** Un document repris après un plantage n'est enregistré nulle part. */
  markUnsaved() {
    this.#saved = schema.nodes.doc.create(null, schema.nodes.page_break.create())
  }

  markSaved(doc: Node) {
    // La mise en page a pu être mesurée pendant l'écriture.
    const { layout } = this.#state.doc.attrs
    this.#saved = doc.attrs.layout === layout ? doc : doc.type.create({ ...doc.attrs, layout }, doc.content)
  }

  focus() {
    this.#view?.focus()
  }

  /** `focus` à `false` laisse le clavier au réglage en cours de manipulation. */
  run(command: Command, focus = true) {
    const view = this.#view
    if (!view) return
    command(view.state, view.dispatch, view)
    if (focus) view.focus()
  }

  #group = 0

  /** Les prochains `runInGroup` s'annuleront en une seule fois. */
  beginGroup() {
    this.#group++
  }

  /** Agit sur le document sans prendre le clavier. */
  runInGroup(command: Command) {
    const view = this.#view
    // `prosemirror-history` réunit les changements d'une même « composition ».
    if (view) command(view.state, (tr) => view.dispatch(tr.setMeta('composition', `group-${this.#group}`)), view)
  }

  /** Demande des images à l'utilisateur et les insère près du curseur. */
  insertImages = async () => {
    const files = await pickImages(true)
    await insertImageFiles(files, (command) => this.run(command), showImageError)
  }

  /** Change l'image de la figure active, en gardant sa largeur et sa légende. */
  replaceImage = async () => {
    const [file] = await pickImages(false)
    if (!file) return
    try {
      this.run(setFigure({ ...(await readImage(file)) }))
    } catch (error) {
      showImageError(messageOf(error))
    }
  }

  /** Demande une équation et l'insère au curseur. */
  insertEquation = () => {
    const { parent } = this.#state.selection.$from
    // Une cellule ou une légende ne contient que des phrases.
    const isSmall = parent.type.name === 'table_cell' || parent.type.name === 'caption'
    return this.#askEquation({ latex: '', display: !isSmall, numbered: true }, true)
  }

  /** Ouvre l'équation sélectionnée dans son éditeur. */
  editEquation = async () => {
    const { node } = activeEquation(this.#state) ?? {}
    if (!node) return
    const display = node.type.name === 'equation'
    await this.#askEquation({ latex: node.attrs.latex, display, numbered: display ? node.attrs.numbered : true }, false)
  }

  async #askEquation(draft: EquationDraft, isNew: boolean) {
    if (equationEditor.current) return
    // Le numéro que LaTeX donnerait à cette équation, sur sa propre ligne.
    let number = ''
    placeEquation({ latex: 'x', display: true, numbered: true }, isNew)(this.#state, ({ doc, selection }) => {
      const numbers = [...getNumbers(doc, 'equation')]
      number = numbers.findLast(([pos]) => pos <= selection.from)?.[1] ?? ''
    })
    const answer = await equationEditor.edit({ draft, isNew, number })
    if (answer) this.run(placeEquation(answer, isNew))
    else this.focus()
  }

  /** Demande une adresse et la pose sur la sélection, ou change le lien où se trouve le curseur. */
  editLink = async () => {
    const answer = await linkDialog.edit(linkDraft(this.#state))
    if (answer) this.run(placeLink(answer.href, answer.text))
    else this.focus()
  }

  openLink = async (href: string) => {
    try {
      if (isTauri()) await invoke('open_link', { url: href })
      else window.open(href, '_blank', 'noopener')
    } catch (error) {
      await dialog.notify("Le lien n'a pas été ouvert", messageOf(error))
      this.focus()
    }
  }

  // La commande du navigateur passe par ProseMirror, comme le raccourci clavier.
  #clipboardCommand(name: 'cut' | 'copy') {
    this.focus()
    document.execCommand(name)
  }
  cut = () => this.#clipboardCommand('cut')
  copy = () => this.#clipboardCommand('copy')

  paste = () => this.#paste(false)
  pastePlain = () => this.#paste(true)

  async #paste(plain: boolean) {
    const view = this.#view
    if (!view) return
    try {
      const { html, text, image } = await readClipboard()
      view.focus()
      if (plain) {
        if (text) view.pasteText(text)
        return
      }
      if (text && pasteUrl(text)(view.state, view.dispatch)) return
      if (html) view.pasteHTML(html)
      else if (text) view.pasteText(text)
      else if (image) {
        const bytes = Uint8Array.from(atob(image), (character) => character.charCodeAt(0))
        await insertImageFiles([new Blob([bytes], { type: 'image/png' })], (command) => this.run(command), showImageError)
      }
    } catch (error) {
      await dialog.notify("Le contenu n'a pas été collé", messageOf(error))
      this.focus()
    }
  }

  /** Place la sélection où l'on a cliqué, sauf si on a cliqué dans ce qui est déjà sélectionné. */
  selectAt({ clientX, clientY, target }: MouseEvent) {
    const view = this.#view
    const at = view?.posAtCoords({ left: clientX, top: clientY })
    if (!view || !at) return
    const { doc, selection, tr } = view.state
    if (selection.ranges.some(({ $from, $to }) => $from.pos < $to.pos && $from.pos <= at.pos && at.pos <= $to.pos)) return
    const node = at.inside < 0 ? null : doc.nodeAt(at.inside)
    const isWhole = node && !node.isText && (node.isAtom || (node.type.name === 'figure' && target instanceof HTMLImageElement))
    view.dispatch(tr.setSelection(isWhole ? NodeSelection.create(doc, at.inside) : TextSelection.near(doc.resolve(at.pos))))
  }

  /** Vérifie de nouveau l'orthographe de tout le document. */
  checkSpelling() {
    if (this.#view) checkAgain(this.#view)
  }

  /** Le mot mal écrit où se trouve le curseur. */
  get mistake() {
    const { selection } = this.#state
    return selection.empty ? mistakeAt(this.#state, selection.from) : null
  }

  /** Remplace un mot mal écrit, en gardant sa mise en forme. */
  correct({ from, to, text }: Mistake, word: string) {
    this.run((state, dispatch) => {
      if (state.doc.textBetween(from, to) !== text) return false
      dispatch?.(state.tr.insertText(word, from, to))
      return true
    })
  }

  can(command: Command) {
    return command(this.#state)
  }

  hasMark(name: MarkName) {
    return isMarkActive(this.#state, name)
  }

  toggleMark = (name: MarkName) => this.run(toggleMark(schema.marks[name]))
  undo = () => this.run(undo)
  redo = () => this.run(redo)
  canUndo = $derived(undo(this.#state))
  canRedo = $derived(redo(this.#state))

  /** Agit sur les résultats de la recherche sans prendre le clavier à son champ, et montre celui qui est sélectionné. */
  search(command: Command) {
    this.run(command, false)
    const view = this.#view
    const area = view?.dom.closest('main')
    if (!view || !area || this.match < 0) return
    const { top, bottom } = view.coordsAtPos(view.state.selection.from)
    const visible = area.getBoundingClientRect()
    // Le panneau de recherche couvre le haut de la page.
    if (top < visible.top + 100 || bottom > visible.bottom - 24) area.scrollTop += top - visible.top - area.clientHeight / 3
  }

  showTop = () => this.#view?.dom.closest('main')?.scrollTo(0, 0)

  /** La page où se trouve un élément, à l'écran. */
  pageOf = (pos: number) => pageAt(this.#state, pos)

  /** Place le curseur à la fin d'un titre ou d'une légende et amène l'élément en haut de la zone de travail. */
  goTo(pos: number) {
    const view = this.#view
    const node = view?.state.doc.nodeAt(pos)
    if (!view || !node) return
    const { doc, tr } = view.state
    const end = node.isTextblock ? pos + node.nodeSize - 1 : pos + (node.firstChild?.nodeSize ?? 0)
    view.dispatch(tr.setSelection(node.isAtom ? NodeSelection.create(doc, pos) : TextSelection.create(doc, end)))
    view.focus()
    const dom = view.nodeDOM(pos)
    if (dom instanceof HTMLElement) dom.scrollIntoView({ block: 'start' })
  }
}

export const editor = new Editor()
