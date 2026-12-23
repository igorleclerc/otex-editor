import { Fragment, type Node } from 'prosemirror-model'
import { translate, type Language } from '../i18n/translate'
import { DEFAULT_BANDS, EMPTY_BAND, type Band, type Bands, type Slot, type SlotKind } from './bands'
import { emptyDocument, sampleDocument } from './sample'
import { schema, type SideAlign } from './schema'
import { DEFAULT_SHEET, type SheetSettings } from './sheet'
import { cleanTitlePage, KINDS, newTitlePage, type TitlePage, type TitlePageKind } from './title-page'
import type { FontId } from './typography'

/** L'allure d'un document, sans son contenu. */
interface Look {
  font: FontId
  fontSize: number
  lineSpacing: number
  sheet: SheetSettings
  bands: Bands
}

interface Template {
  label: string
  description: string
  look: Partial<Look>
  /** La page de garde, à remplir. */
  title?: { kind: TitlePageKind; color: string; layout?: TitlePage['layout'] }
  content: () => readonly Node[]
}

const heading = (level: number, text: string, numbered = true) => schema.node('heading', { level, numbered }, schema.text(text))
const paragraph = (text = '', align = 'justify') => schema.node('paragraph', { align }, text ? schema.text(text) : [])
const strong = (text: string) => schema.text(text, [schema.marks.strong.create()])
const list = (kind: 'bullet_list' | 'ordered_list', ...items: string[]) =>
  schema.node(kind, null, items.map((item) => schema.node('list_item', null, paragraph(item))))
const breakPage = () => schema.node('page_break')
const contents = () => [heading(1, 'Table des matières', false), schema.node('contents', { kind: 'headings', depth: 2 }), breakPage()]
/** La liste des sources citées, sous son titre. */
const references = (title = 'Bibliographie') => [heading(1, title, false), schema.node('bibliography'), paragraph()]

function table(caption: string, rows: string[][], align: SideAlign[] = []) {
  const cells = (row: string[]) =>
    row.map((text, column) => schema.node('table_cell', { align: align[column] ?? 'left' }, text ? schema.text(text) : []))
  return schema.node('table_figure', { numbered: !!caption }, [
    schema.node('caption', null, caption ? schema.text(caption) : []),
    schema.node('table', null, rows.map((row) => schema.node('table_row', null, cells(row)))),
  ])
}

const band = (left: SlotKind, center: SlotKind, right: SlotKind): Band => [left, center, right].map((show): Slot => ({ show })) as Band
const bands = (header: Band, footer: Band, rule = false): Bands => ({ header, footer, rule })

export const TEMPLATES = {
  blank: {
    label: 'Document vierge',
    description: 'Sans mise en forme',
    look: {},
    content: () => emptyDocument.children,
  },
  tour: {
    label: 'Visite guidée',
    description: "Découvrir l'éditeur en une page",
    look: {},
    content: () => sampleDocument.children,
  },
  letter: {
    label: 'Lettre',
    description: 'Courrier sur une page',
    look: { font: 'latin-modern-sans', fontSize: 11, lineSpacing: 1.5, bands: { ...DEFAULT_BANDS, footer: EMPTY_BAND } },
    content: () => [
      schema.node('paragraph', { align: 'left' }, [
        strong('[Prénom Nom]'),
        schema.node('hard_break'),
        schema.text('[Adresse]'),
        schema.node('hard_break'),
        schema.text('[Code postal et ville]'),
      ]),
      paragraph(),
      schema.node('paragraph', { align: 'left' }, [
        strong('[Destinataire]'),
        schema.node('hard_break'),
        schema.text('[Adresse du destinataire]'),
      ]),
      paragraph('[Ville], le [date]', 'left'),
      schema.node('paragraph', { align: 'left' }, strong('Objet : [objet de la lettre]')),
      paragraph('Madame, Monsieur,'),
      paragraph('[Dites en une phrase pourquoi vous écrivez.]'),
      paragraph('[Donnez les détails utiles, puis ce que vous attendez de votre destinataire.]'),
      paragraph("Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées."),
      paragraph(),
      paragraph('[Prénom Nom]', 'left'),
    ],
  },
  article: {
    label: 'Article scientifique',
    description: 'Résumé, méthode, résultats',
    look: { font: 'tex-gyre-termes', fontSize: 11, lineSpacing: 1.5, bands: bands(band('title', 'none', 'none'), band('none', 'none', 'page')) },
    title: { kind: 'article', color: '8C1D40' },
    content: () => [
      heading(1, 'Introduction', false),
      paragraph("[Le problème étudié, ce que l'on sait déjà et la question posée.]"),
      heading(1, 'Matériel et méthodes', false),
      paragraph('[Ce qui a été fait, avec assez de détails pour refaire le travail.]'),
      heading(1, 'Résultats', false),
      paragraph('[Ce qui a été observé, avec les figures et les tableaux.]'),
      heading(1, 'Discussion', false),
      paragraph('[Ce que montrent les résultats, et leurs limites.]'),
      heading(1, 'Conclusion', false),
      paragraph('[La réponse à la question, en quelques phrases.]'),
      ...references('Références'),
    ],
  },
  lab: {
    label: "Compte rendu d'expérience",
    description: 'Protocole, mesures, analyse',
    look: { font: 'latin-modern-sans', fontSize: 11, lineSpacing: 1.5, bands: bands(EMPTY_BAND, band('title', 'none', 'pages')) },
    title: { kind: 'lab', color: '0F6B66' },
    content: () => [
      heading(1, 'Matériel', false),
      list('bullet_list', '[Appareil ou produit]', '[Appareil ou produit]'),
      heading(1, 'Protocole', false),
      list('ordered_list', '[Première étape]', '[Deuxième étape]'),
      heading(1, 'Mesures', false),
      table('Mesures relevées', [['Essai', 'Condition', 'Valeur', 'Incertitude'], ['1', '', '', ''], ['2', '', '', ''], ['3', '', '', '']], ['left', 'left', 'right', 'right']),
      heading(1, 'Analyse', false),
      paragraph('[Ce que disent les mesures, et les sources d’erreur.]'),
      heading(1, 'Conclusion', false),
      paragraph("[L'objectif est-il atteint ?]"),
    ],
  },
  technical: {
    label: 'Documentation technique',
    description: 'Guide, manuel, spécification',
    look: { font: 'tex-gyre-heros', fontSize: 10, lineSpacing: 1.5, bands: bands(band('title', 'none', 'chapter'), band('none', 'none', 'pages'), true) },
    title: { kind: 'technical', color: 'A3450B' },
    content: () => [
      ...contents(),
      heading(1, 'Présentation'),
      paragraph('[À quoi sert le produit, et à qui s’adresse ce document.]'),
      heading(1, 'Installation'),
      heading(2, 'Prérequis'),
      list('bullet_list', '[Prérequis]', '[Prérequis]'),
      heading(2, 'Étapes'),
      list('ordered_list', '[Première étape]', '[Deuxième étape]'),
      heading(1, 'Utilisation'),
      paragraph('[Les tâches courantes, une section pour chacune.]'),
      heading(1, 'Caractéristiques'),
      table('Caractéristiques', [['Paramètre', 'Valeur', 'Unité'], ['', '', ''], ['', '', '']], ['left', 'right', 'left']),
      heading(1, 'Dépannage'),
      paragraph('[Les problèmes connus et leur solution.]'),
    ],
  },
  report: {
    label: 'Rapport professionnel',
    description: 'Synthèse, constats, suites',
    look: { font: 'tex-gyre-heros', fontSize: 11, lineSpacing: 1.5, bands: bands(band('none', 'none', 'title'), band('none', 'none', 'pages')) },
    title: { kind: 'report', color: '1F3A5F' },
    content: () => [
      heading(1, 'Synthèse', false),
      paragraph('[L’essentiel en dix lignes, pour qui ne lira que cette page.]'),
      heading(1, 'Contexte'),
      paragraph('[Pourquoi ce rapport, et sur quelle période.]'),
      heading(1, 'Constats'),
      paragraph('[Les faits et les chiffres.]'),
      heading(1, 'Recommandations'),
      list('ordered_list', '[Première recommandation]', '[Deuxième recommandation]'),
      heading(1, 'Suites à donner'),
      table('Calendrier', [['Action', 'Responsable', 'Échéance'], ['', '', ''], ['', '', '']]),
    ],
  },
  proposal: {
    label: 'Proposition commerciale',
    description: 'Besoin, offre, prix',
    look: { font: 'latin-modern-sans', fontSize: 11, lineSpacing: 1.5, bands: bands(EMPTY_BAND, band('title', 'none', 'page')) },
    title: { kind: 'proposal', color: '5B3FA0' },
    content: () => [
      heading(1, 'Votre besoin', false),
      paragraph('[Ce que le client cherche à obtenir, avec ses mots.]'),
      heading(1, 'Notre réponse', false),
      paragraph('[Ce que vous proposez, et ce que cela change pour lui.]'),
      heading(1, 'Déroulement', false),
      list('ordered_list', '[Première étape]', '[Deuxième étape]', '[Livraison]'),
      heading(1, 'Prix', false),
      table('Détail du prix', [['Prestation', 'Quantité', 'Prix HT'], ['', '', ''], ['', '', ''], ['Total', '', '']], ['left', 'right', 'right']),
      heading(1, 'Conditions', false),
      paragraph('[Durée de validité, paiement, garanties.]'),
    ],
  },
  meeting: {
    label: 'Compte rendu de réunion',
    description: 'Décisions et actions',
    look: { font: 'tex-gyre-heros', fontSize: 11, lineSpacing: 1.5, sheet: { ...DEFAULT_SHEET, margins: 'narrow' }, bands: bands(EMPTY_BAND, band('none', 'none', 'pages')) },
    content: () => [
      heading(1, 'Compte rendu : [sujet de la réunion]', false),
      paragraph('[Date], [lieu]', 'left'),
      schema.node('paragraph', { align: 'left' }, [strong('Présents : '), schema.text('[noms]')]),
      heading(2, 'Ordre du jour', false),
      list('ordered_list', '[Premier point]', '[Deuxième point]'),
      heading(2, 'Décisions', false),
      list('bullet_list', '[Décision prise]', '[Décision prise]'),
      heading(2, 'Actions', false),
      table('', [['Action', 'Responsable', 'Échéance'], ['', '', ''], ['', '', ''], ['', '', '']]),
      heading(2, 'Prochaine réunion', false),
      paragraph('[Date et lieu]', 'left'),
    ],
  },
  book: {
    label: 'Livre',
    description: 'Roman, essai, en format A5',
    look: { font: 'tex-gyre-pagella', fontSize: 10, lineSpacing: 1.5, sheet: { ...DEFAULT_SHEET, format: 'a5' }, bands: bands(band('none', 'chapter', 'none'), band('none', 'page', 'none')) },
    title: { kind: 'book', color: '2F6B3A' },
    content: () => [
      heading(1, '[Titre du premier chapitre]'),
      paragraph('[Votre histoire commence ici.]'),
      breakPage(),
      heading(1, '[Titre du deuxième chapitre]'),
      paragraph('[La suite.]'),
    ],
  },
  project: {
    label: 'Rapport de projet',
    description: 'Objectifs, réalisation, bilan',
    look: { font: 'latin-modern-sans', fontSize: 11, lineSpacing: 1.5, bands: bands(band('title', 'none', 'none'), band('none', 'none', 'page'), true) },
    title: { kind: 'project', color: '1A5BBE', layout: 'strip' },
    content: () => [
      ...contents(),
      heading(1, 'Introduction'),
      paragraph('[Le sujet, l’équipe et les objectifs.]'),
      heading(1, 'Conception'),
      paragraph('[Les choix faits, et pourquoi.]'),
      heading(1, 'Réalisation'),
      paragraph('[Le travail accompli, avec des images.]'),
      heading(1, 'Bilan'),
      paragraph('[Ce qui marche, ce qui reste à faire.]'),
    ],
  },
  internship: {
    label: 'Rapport de stage',
    description: 'Entreprise et école',
    look: { font: 'tex-gyre-pagella', fontSize: 11, lineSpacing: 1.5 },
    title: { kind: 'internship', color: '2F6B3A' },
    content: () => [
      heading(1, 'Remerciements', false),
      paragraph('[Les personnes qui vous ont aidé pendant le stage.]'),
      breakPage(),
      ...contents(),
      heading(1, "L'entreprise"),
      paragraph("[Son activité, sa taille et le service où vous avez travaillé.]"),
      heading(1, 'Les missions'),
      paragraph('[Ce qui vous a été confié, et comment vous l’avez fait.]'),
      heading(1, 'Bilan'),
      paragraph('[Ce que vous avez appris.]'),
      heading(1, 'Conclusion', false),
      paragraph(),
    ],
  },
  thesis: {
    label: 'Mémoire ou thèse',
    description: 'Master, doctorat',
    look: { font: 'latin-modern-roman', fontSize: 12, lineSpacing: 1.5, bands: bands(band('none', 'none', 'chapter'), band('none', 'page', 'none'), true) },
    title: { kind: 'thesis', color: '1F1F1F' },
    content: () => [
      heading(1, 'Remerciements', false),
      paragraph(),
      breakPage(),
      heading(1, 'Résumé', false),
      paragraph('[Le sujet, la méthode et les résultats, en une page.]'),
      breakPage(),
      ...contents(),
      heading(1, 'Introduction'),
      paragraph('[Le sujet, son intérêt et la question à laquelle vous répondez.]'),
      heading(1, "État de l'art"),
      paragraph('[Ce que d’autres ont déjà montré.]'),
      heading(1, 'Méthodologie'),
      paragraph('[Comment vous avez travaillé.]'),
      heading(1, 'Résultats'),
      paragraph('[Ce que vous avez trouvé.]'),
      heading(1, 'Conclusion', false),
      paragraph('[La réponse à votre question, et les pistes ouvertes.]'),
      ...references(),
    ],
  },
} satisfies Record<string, Template>

export type TemplateId = keyof typeof TEMPLATES

export const templateOf = (id: TemplateId): Template => TEMPLATES[id]
export const isTemplate = (id: unknown): id is TemplateId => typeof id === 'string' && Object.hasOwn(TEMPLATES, id)

/** Les modèles par secteur. Un modèle peut servir dans plusieurs. */
export const SECTORS: [label: string, templates: TemplateId[]][] = [
  ['Général', ['blank', 'letter', 'tour']],
  ['Science', ['article', 'lab', 'thesis']],
  ['Technique', ['technical', 'project', 'lab']],
  ['Entreprise', ['report', 'proposal', 'meeting', 'letter']],
  ['Édition##publishing', ['book', 'article']],
  ['Études', ['project', 'internship', 'thesis', 'lab']],
]

/** Ceux que l'accueil montre d'abord : un par usage. */
export const FEATURED: TemplateId[] = ['blank', 'report', 'article', 'technical', 'book']

const DEFAULT_LOOK: Look = { font: 'latin-modern-roman', fontSize: 12, lineSpacing: 1.5, sheet: DEFAULT_SHEET, bands: DEFAULT_BANDS }
export const lookOf = (id: TemplateId): Look => ({ ...DEFAULT_LOOK, ...templateOf(id).look })

/** La page de garde d'un modèle. Elle montre des exemples tant qu'elle n'est pas remplie. */
export function titlePageOf(id: TemplateId): TitlePage | null {
  const { title } = templateOf(id)
  return title ? cleanTitlePage({ ...newTitlePage(), layout: KINDS[title.kind].layout, ...title }) : null
}

/** Les textes des modèles sont écrits en français, puis traduits un à un. */
const inLanguage = (node: Node, language: Language): Node =>
  node.isText ? schema.text(translate(node.text!, language), node.marks) : node.copy(Fragment.from(node.children.map((child) => inLanguage(child, language))))

export function createDocument(id: TemplateId, language: Language): Node {
  const content = templateOf(id).content().map((node) => inLanguage(node, language))
  return schema.node('doc', { ...lookOf(id), language, template: id, titlePage: titlePageOf(id) }, content)
}
