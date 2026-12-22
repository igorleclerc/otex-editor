import { untrack } from 'svelte'
import { toggleMark } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { dialog } from '../state/dialog.svelte'
import { equationEditor } from '../state/equation.svelte'
import { crossReference } from '../state/cross-reference.svelte'
import { bibliography } from '../state/bibliography.svelte'
import { activeCitation, countCitations, isBibliographySelected } from './citation'
import { activeAlign, activeFont, activeFontSize, activeList, activeStyle, isMarkActive } from './commands'
import { activeContents } from './contents'
import { activeCrossReference } from './cross-reference'
import { activeEquation, placeEquation, type EquationDraft } from './equation'
import { activeFigure, insertImageFiles, setFigure } from './figure'
import { activeFootnote, findClicksInNotes } from './footnote'
import { columnsAt } from './figure-row'
import { readImage } from './image'
import { countWords, getNumbers, getOutline } from './outline'
import { pageAt, type Layout } from './pagination'
import { createPlugins } from './plugins'
import { sampleDocument } from './sample'
import { schema, type EquationAlign, type SideAlign, type MarkName, type TableBorders } from './schema'
import type { CitationStyle, Source } from './sources'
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

function pickImages(multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = multiple
    input.hidden = true
    const finish = () => {
      input.remove()
      resolve([...input.files!])
    }
    input.onchange = finish
    input.oncancel = finish
    // Hors de la page, WebKit peut libérer le champ avant que l'utilisateur ait choisi.
    document.body.append(input)
    input.click()
  })
}

async function showImageError(message: string) {
  await dialog.notify("L'image n'a pas été insérée", message)
  editor.focus()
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
      doc: sampleDocument,
      plugins: createPlugins({
        onLayout: (layout) => (this.layout = layout),
        onError: showImageError,
        onEditEquation: () => this.editEquation(),
        onOpenSource: (key) => bibliography.open(key),
        onGoTo: (pos) => this.goTo(pos),
        onEditCrossReference: () => crossReference.open(),
      }),
    }),
  )
  #view: EditorView | null = null
  #doc = $derived(this.#state.doc)

  /** Le document tel qu'il a été enregistré ou ouvert pour la dernière fois. */
  #saved = $state.raw(sampleDocument)
  readonly modified = $derived(!this.#doc.eq(this.#saved))

  readonly outline = $derived(getOutline(this.#doc))
  readonly words = $derived(countWords(this.#doc))
  readonly style = $derived(activeStyle(this.#state))
  readonly list = $derived(activeList(this.#state))
  readonly align = $derived(activeAlign(this.#state))
  readonly font = $derived(activeFont(this.#state))
  readonly fontSize = $derived(activeFontSize(this.#state))
  /** Réglages de tout le document. */
  readonly settings = $derived(this.#doc.attrs as { font: FontId; fontSize: number; lineSpacing: number; citationStyle: CitationStyle; pageNumbers: boolean })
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
  readonly sources = $derived(this.#doc.attrs.sources as Source[])
  readonly citationCounts = $derived(countCitations(this.#doc))
  /** Position du titre de la section courante, pour le plan. */
  readonly currentSection = $derived.by(() => {
    const { from } = this.#state.selection
    return this.outline.findLast((item) => item.pos <= from)?.pos
  })

  mount(place: HTMLElement) {
    const view = new EditorView(place, {
      // Sans `untrack`, chaque frappe recréerait la vue et ferait perdre le focus.
      state: untrack(() => this.#state),
      attributes: { 'aria-label': 'Document', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'false' },
      dispatchTransaction: (tr) => {
        this.#state = view.state.apply(tr)
        view.updateState(this.#state)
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
  load(doc: Node) {
    this.#state = EditorState.create({ doc, plugins: this.#state.plugins })
    this.#saved = doc
    this.#view?.updateState(this.#state)
    this.#view?.dom.closest('main')?.scrollTo(0, 0)
  }

  markSaved(doc: Node) {
    this.#saved = doc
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
