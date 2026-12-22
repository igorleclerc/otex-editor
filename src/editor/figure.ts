import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import { insertionPoint } from './commands'
import { placeBeside, sideAt } from './figure-row'
import { naturalWidth, readImage, type Picture } from './image'
import { schema, type FigureAlign } from './schema'

const { nodes } = schema

/** La figure sélectionnée, ou celle dont on écrit la légende. */
export function activeFigure({ selection }: EditorState): { node: Node; pos: number } | null {
  if (selection instanceof NodeSelection && selection.node.type === nodes.figure) {
    return { node: selection.node, pos: selection.from }
  }
  const { $from } = selection
  return $from.parent.type === nodes.caption ? { node: $from.node(-1), pos: $from.before(-1) } : null
}

const createFigure = (image: Picture) =>
  nodes.figure.create({ ...image, width: naturalWidth(image) }, nodes.caption.create())

/** Insère les images à `pos`, ou près du curseur, puis place le curseur dans la première légende. */
export function insertFigures(images: Picture[], pos?: number): Command {
  return (state, dispatch) => {
    if (!images.length) return false
    const { tr } = state
    const figures = images.map(createFigure)
    const $at = pos === undefined ? state.selection.$to : state.doc.resolve(pos)
    const isEmptyParagraph = $at.depth === 1 && $at.parent.type === nodes.paragraph && $at.parent.childCount === 0
    const start = isEmptyParagraph ? $at.before() : insertionPoint($at)
    if (isEmptyParagraph) tr.delete(start, $at.after())
    tr.insert(start, figures)
    // De quoi écrire après une figure placée à la fin du document.
    const end = start + figures.reduce((size, figure) => size + figure.nodeSize, 0)
    if (!tr.doc.nodeAt(end)) tr.insert(end, nodes.paragraph.create())
    tr.setSelection(TextSelection.create(tr.doc, start + 2))
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

/** Change la largeur, l'alignement, le numéro ou l'image de la figure active. */
export function setFigure(attrs: Partial<Picture & { width: number; align: FigureAlign; numbered: boolean }>): Command {
  return (state, dispatch) => {
    const figure = activeFigure(state)
    if (!figure) return false
    const tr = state.tr
    for (const [name, value] of Object.entries(attrs)) tr.setNodeAttribute(figure.pos, name, value)
    if (state.selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc, figure.pos))
    dispatch?.(tr)
    return true
  }
}

/** Entrée dans une légende : on reprend le texte après la figure. */
export const leaveCaption: Command = (state, dispatch) => {
  const { $to } = state.selection
  if ($to.parent.type !== nodes.caption) return false
  const after = $to.after(1)
  const tr = state.tr
  const next = tr.doc.nodeAt(after)
  if (next?.type !== nodes.paragraph || next.childCount) tr.insert(after, nodes.paragraph.create())
  tr.setSelection(TextSelection.create(tr.doc, after + 1))
  dispatch?.(tr.scrollIntoView())
  return true
}

/** Retour arrière au début d'une légende : sélectionne la figure, qu'un second appui supprime. */
export const selectFigureFromCaption: Command = (state, dispatch) => {
  const { $from, empty } = state.selection
  if (!empty || $from.parent.type !== nodes.caption || $from.parentOffset > 0) return false
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, $from.before(-1))))
  return true
}

/** Suppr à la fin d'une légende ne doit pas y faire entrer le texte qui suit. */
export const stopAtCaptionEnd: Command = ({ selection: { $from, empty } }) =>
  empty && $from.parent.type === nodes.caption && $from.parentOffset === $from.parent.content.size

const imageFiles = (data: DataTransfer | null) => [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'))

/** Insère des fichiers image. `onError` reçoit la phrase à montrer. */
export async function insertImageFiles(
  files: Blob[],
  run: (command: Command) => void,
  onError: (message: string) => void,
  insert: (images: Picture[]) => Command = insertFigures,
) {
  const results = await Promise.allSettled(files.map(readImage))
  const images = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  if (images.length) {
    run(insert(images))
  }
  const failure = results.find((result) => result.status === 'rejected')
  if (failure) onError(failure.reason instanceof Error ? failure.reason.message : String(failure.reason))
}

/** Clic sur une image, images collées ou déposées depuis un dossier. */
export const figures = (onError: (message: string) => void) =>
  new Plugin({
    props: {
      handleDOMEvents: {
        // Dès l'appui, pour que faire glisser l'image déplace la figure entière.
        mousedown: (view, event) => {
          const figure = event.target instanceof HTMLImageElement && event.target.closest('figure')
          if (!figure) {
            // Une figure sélectionnée se fait glisser tout entière : dans sa légende, on veut choisir du texte.
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })
            const $pos = pos && view.state.doc.resolve(pos.pos)
            if (view.state.selection instanceof NodeSelection && $pos?.parent.type === nodes.caption) {
              view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, $pos.pos)))
            }
            return false
          }
          const { tr } = view.state
          const pos = view.state.doc.resolve(view.posAtDOM(figure, 0)).before()
          view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)))
          view.focus()
          return true
        },
      },
      // ProseMirror relit parfois la sélection du navigateur : une figure entière n'est pas du texte.
      createSelectionBetween: (_, $anchor, $head) => {
        const [$from, $to] = $anchor.pos < $head.pos ? [$anchor, $head] : [$head, $anchor]
        const node = $from.nodeAfter
        const isWhole = node?.type === nodes.figure && $from.pos + node.nodeSize === $to.pos
        return isWhole ? new NodeSelection($from) : null
      },
      handlePaste: (view, { clipboardData }) => {
        const files = imageFiles(clipboardData)
        // Word et Excel joignent une image du texte copié : c'est le texte qu'on veut.
        if (!files.length || clipboardData?.getData('text/plain')) return false
        void insertImageFiles(files, (command) => command(view.state, view.dispatch), onError)
        return true
      },
      handleDrop: (view, event) => {
        const files = imageFiles(event.dataTransfer)
        if (!files.length) return false
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        const beside = sideAt(view, event, files.length)
        view.focus()
        const insert = (images: Picture[]): Command => (state, dispatch) =>
          (beside && placeBeside(beside.target, beside.side, images.map(createFigure))(state, dispatch)) ||
          // Le document a pu raccourcir pendant la lecture.
          insertFigures(images, pos && Math.min(pos, state.doc.content.size))(state, dispatch)
        void insertImageFiles(files, (command) => command(view.state, view.dispatch), onError, insert)
        return true
      },
    },
  })
