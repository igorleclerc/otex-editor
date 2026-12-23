import type { Node } from 'prosemirror-model'
import type { Sheet } from './sheet'

/** Ce que retient une figure : l'image elle-même et ses dimensions d'origine. */
export interface Picture {
  /** URL `data:` en PNG ou en JPEG, les formats que LaTeX sait lire. */
  src: string
  pixelWidth: number
  pixelHeight: number
}

export const IMAGE_SOURCE = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+=*)$/

/** Espace entre deux images côte à côte. */
const COLUMN_GAP = 20
/** Part de la hauteur du texte : une image trop haute ne laisserait pas de place à sa légende. */
export const MAX_HEIGHT = 0.8

/** Largeur d'une colonne quand `columns` images partagent la ligne, en pixels de page. */
export const columnWidth = ({ textWidth }: Sheet, columns: number) => (textWidth - (columns - 1) * COLUMN_GAP) / columns

/** Taille d'une figure, en pixels de page. À l'écran, la feuille de style fait le même calcul. */
export function figureSize({ attrs }: Node, sheet: Sheet, columns = 1): { width: number; height: number } {
  const ratio = attrs.pixelHeight / attrs.pixelWidth
  const width = Math.min((sheet.textWidth * attrs.width) / 100, columnWidth(sheet, columns), (MAX_HEIGHT * sheet.textHeight) / ratio)
  return { width, height: width * ratio }
}

/** Largeur de départ, en pour cent du texte : la taille naturelle, sans déborder. */
export const naturalWidth = ({ pixelWidth }: Picture, { textWidth }: Sheet) =>
  Math.min(100, Math.max(10, Math.round((pixelWidth / textWidth) * 20) * 5))

/** L'orientation EXIF d'un JPEG, de 1 (droite) à 8. LaTeX l'ignore, contrairement au navigateur. */
export function jpegOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  try {
    for (let at = 2; view.getUint8(at) === 0xff && view.getUint8(at + 1) !== 0xda; at += 2 + view.getUint16(at + 2)) {
      // Segment APP1 qui commence par « Exif ».
      if (view.getUint8(at + 1) !== 0xe1 || view.getUint32(at + 4) !== 0x45786966) continue
      const tiff = at + 10
      const little = view.getUint16(tiff) === 0x4949
      const directory = tiff + view.getUint32(tiff + 4, little)
      const count = view.getUint16(directory, little)
      for (let i = 0; i < count; i++) {
        const entry = directory + 2 + i * 12
        if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little)
      }
    }
  } catch {
    // Un en-tête coupé ou abîmé : l'image reste utilisable, sans orientation.
  }
  return 1
}

const isPng = (bytes: Uint8Array) => [0x89, 0x50, 0x4e, 0x47].every((byte, i) => bytes[i] === byte)
const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8

const MAX_BYTES = 30 * 1024 * 1024
/** Un dessin vectoriel n'a pas de pixels : on lui en donne assez pour une impression nette. */
const VECTOR_WIDTH = 2000

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** Demande des images à l'utilisateur. */
export function pickImages(multiple: boolean): Promise<File[]> {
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

/** Prépare une image pour le document. Les formats que LaTeX ne lit pas sont convertis. */
export async function readImage(file: Blob): Promise<Picture> {
  if (file.size > MAX_BYTES) throw new Error("Cette image dépasse 30 Mo. Réduisez-la avant de l'insérer.")
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = isPng(bytes) ? 'image/png' : isJpeg(bytes) ? 'image/jpeg' : null

  const image = new Image()
  const src = await toDataUrl(type ? new Blob([bytes], { type }) : file)
  try {
    // Sans décoder l'image entière : une photo y prendrait un long moment.
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = src
    })
  } catch {
    throw new Error("Ce fichier n'est pas une image que l'application sait lire.")
  }
  const { naturalWidth: pixelWidth, naturalHeight: pixelHeight } = image
  if (type && !(type === 'image/jpeg' && jpegOrientation(bytes) !== 1)) return { src: image.src, pixelWidth, pixelHeight }

  const scale = file.type === 'image/svg+xml' ? VECTOR_WIDTH / (pixelWidth || 300) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((pixelWidth || 300) * scale)
  canvas.height = Math.round((pixelHeight || 150) * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  const converted = type ? canvas.toDataURL(type, 0.92) : canvas.toDataURL('image/png')
  if (!IMAGE_SOURCE.test(converted)) throw new Error('Cette image est trop grande pour être convertie.')
  return { src: converted, pixelWidth: canvas.width, pixelHeight: canvas.height }
}
