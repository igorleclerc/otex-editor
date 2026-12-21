import { schema } from './schema'

const h = (level: number, text: string, numbered = true) => schema.node('heading', { level, numbered }, schema.text(text))
const p = (text: string) => schema.node('paragraph', null, schema.text(text))
const li = (text: string) => schema.node('list_item', null, p(text))

/** Un nouveau document : un paragraphe vide. */
export const emptyDocument = schema.node('doc', null, schema.node('paragraph'))

/** Document d'exemple affiché au démarrage, en attendant l'écran d'accueil. */
export const sampleDocument = schema.node('doc', null, [
  h(1, 'Introduction'),
  h(2, 'Contexte'),
  p(
    "Cette page est modifiable : cliquez dans le texte et écrivez. Les titres se numérotent tout seuls et le plan, à gauche, se met à jour en même temps.",
  ),
  p("L'onglet Accueil permet de mettre en forme le texte :"),
  schema.node('bullet_list', null, [
    li('gras, italique, souligné, exposant, indice et petites capitales ;'),
    li('listes à puces ou numérotées, avec la touche Tab pour créer un sous-niveau ;'),
    li('alignement des paragraphes ;'),
    li('police et taille du texte sélectionné.'),
  ]),
  h(2, 'Problématique'),
  p('Les styles Titre 1 et Titre 2 structurent le document. Le style Citation met un passage en retrait :'),
  schema.node('blockquote', null, p('Une citation longue se présente dans son propre bloc, sans guillemets.')),
  h(1, 'Méthodologie'),
  h(2, 'Démarche'),
  p('Ajoutez, déplacez ou supprimez des sections : la numérotation suit.'),
  schema.node('page_break'),
  h(1, 'Conclusion', false),
  p("Un titre peut aussi ne pas être numéroté. Ce réglage se trouve dans le panneau Propriétés, à droite."),
])
