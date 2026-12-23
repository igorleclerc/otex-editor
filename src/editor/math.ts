import { t } from '../i18n/index.svelte'

const words = (list: string) => list.trim().split(/\s+/)

/** Les commandes qu'une équation peut contenir. Les autres pourraient lire des fichiers ou bloquer le PDF. */
export const COMMANDS = new Set(
  words(`
    alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa varkappa lambda mu nu xi pi varpi rho
    varrho sigma varsigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega
    sum prod coprod int iint iiint oint bigcup bigcap bigvee bigwedge bigoplus bigotimes limits nolimits
    pm mp times div cdot ast star circ bullet oplus ominus otimes oslash odot wedge vee land lor neg lnot setminus
    backslash cap cup sqcap sqcup dagger diamond ltimes rtimes bowtie
    leq le geq ge neq ne equiv approx sim simeq cong propto ll gg prec succ preceq succeq perp parallel mid nmid nparallel
    vdash dashv models leqslant geqslant asymp doteq triangleq lt gt lesssim gtrsim
    subset supset subseteq supseteq subsetneq supsetneq nsubseteq nsupseteq in notin ni emptyset varnothing not
    forall exists nexists therefore because top bot angle square triangle checkmark complement
    leftarrow rightarrow leftrightarrow Leftarrow Rightarrow Leftrightarrow uparrow downarrow updownarrow Uparrow Downarrow
    longleftarrow longrightarrow longleftrightarrow Longleftarrow Longrightarrow Longleftrightarrow to gets iff implies
    mapsto longmapsto hookrightarrow hookleftarrow nearrow searrow swarrow nwarrow rightharpoonup rightharpoondown
    leftharpoonup leftharpoondown rightleftharpoons rightarrowtail twoheadrightarrow xrightarrow xleftarrow
    partial nabla infty hbar ell Re Im aleph degree prime doubleprime ldots cdots vdots ddots dots dotsb dotsc colon
    differentialD exponentialE imaginaryI imaginaryJ
    sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth exp ln log lg lim liminf limsup sup inf max min det
    dim ker deg gcd arg hom Pr bmod pmod operatorname
    frac dfrac tfrac cfrac sqrt binom dbinom tbinom overset underset stackrel
    overline underline hat widehat tilde widetilde bar vec dot ddot check breve acute grave
    overrightarrow overleftarrow overbrace underbrace boxed
    left right middle langle rangle lfloor rfloor lceil rceil lbrace rbrace lbrack rbrack vert Vert lvert rvert lVert rVert
    big Big bigg Bigg bigl bigr Bigl Bigr biggl biggr Biggl Biggr
    text mathrm mathbf mathit mathsf mathtt mathbb mathcal mathfrak boldsymbol displaystyle textstyle scriptstyle
    quad qquad textbackslash textbraceleft textbraceright textasciicircum textasciitilde
  `),
)
const SYMBOLS = new Set([...'\\{}|,;:! %&$#_'])
const ENVIRONMENTS = new Set(words('matrix pmatrix bmatrix Bmatrix vmatrix Vmatrix smallmatrix cases aligned gathered'))

/** Dit ce qui empêche d'écrire cette équation dans le PDF, ou `null` si tout va bien. */
export function mathError(latex: string): string | null {
  // Dans TeX, « ^^ » suivi d'un code peut écrire n'importe quel caractère, même « \ ».
  if (/\p{Cc}|\^\^/u.test(latex)) return "L'équation contient un caractère interdit."
  /** Ce qui reste à fermer : une accolade, un `\left` ou un environnement. */
  const open: string[] = []
  let textDepth = 0
  const unclosed = "Une accolade ou une parenthèse n'est pas refermée."

  for (const [token, name, environment] of latex.matchAll(/\\(begin|end)\{(\w*)\}|\\text *\{|\\[a-zA-Z]+|\\.|[^\\]|\\/gu)) {
    const inText = textDepth > 0
    if (name === 'begin') {
      if (inText || !ENVIRONMENTS.has(environment)) return t("« {token} » n'est pas pris en charge.", { token })
      open.push(environment)
    } else if (name === 'end') {
      if (open.pop() !== environment) return unclosed
    } else if (/^\\text *\{$/.test(token)) {
      open.push('text')
      textDepth++
    } else if (token === '{') open.push('{')
    else if (token === '}') {
      const group = open.pop()
      if (group === 'text') textDepth--
      else if (group !== '{') return unclosed
    } else if (token === '\\left') open.push('left')
    else if (token === '\\right') {
      if (open.pop() !== 'left') return unclosed
    } else if (token === '&' || token === '\\\\') {
      if (!ENVIRONMENTS.has(open.at(-1) ?? '')) return "Plusieurs lignes ou colonnes ne s'écrivent que dans une matrice ou un alignement."
    } else if (token[0] === '\\') {
      const command = token.slice(1)
      if (!COMMANDS.has(command) && !SYMBOLS.has(command)) return t("La commande « {token} » n'est pas prise en charge.", { token })
    } else if ('$#%'.includes(token) || (inText && '^_'.includes(token))) {
      return t('Le signe « {token} » doit être précédé de « \\ ».', { token })
    } else if (!inText && token > '~') return t('Le caractère « {token} » doit être placé dans du texte.', { token })
  }
  return open.length ? unclosed : null
}

/** Case qu'il reste à remplir dans une équation. */
export const PLACEHOLDER = '\\placeholder{}'

interface Symbol {
  latex: string
  name: string
}

/** Une ligne par symbole : son LaTeX, puis son nom. `#0` reçoit la sélection, `#?` est une case à remplir. */
const palette = (lines: string): Symbol[] =>
  lines
    .trim()
    .split('\n')
    .map((line) => {
      const [latex, name] = line.trim().split(' | ')
      return { latex, name }
    })

/** Les symboles de l'éditeur d'équation, par catégorie. */
export const PALETTES: Record<string, Symbol[]> = {
  Fréquents: palette(String.raw`
    \frac{#0}{#?} | Fraction
    #@^{#?} | Exposant
    #@_{#?} | Indice
    \sqrt{#0} | Racine carrée
    \sum_{#?}^{#?} | Somme
    \int_{#?}^{#?} | Intégrale
    \lim_{#?\to #?} | Limite
    \left(#0\right) | Parenthèses
    \alpha | Alpha
    \beta | Bêta
    \gamma | Gamma
    \delta | Delta
    \lambda | Lambda
    \mu | Mu
    \pi | Pi
    \sigma | Sigma
    \pm | Plus ou moins
    \times | Multiplié par
    \div | Divisé par
    \cdot | Point médian
    \leq | Inférieur ou égal
    \geq | Supérieur ou égal
    \neq | Différent de
    \approx | Environ égal
    \infty | Infini
    \to | Tend vers
    \in | Appartient à
    \partial | Dérivée partielle
    \nabla | Nabla
    \degree | Degré
    \vec{#0} | Vecteur
    \text{texte} | Texte`),
  Grec: palette(String.raw`
    \alpha | Alpha
    \beta | Bêta
    \gamma | Gamma
    \delta | Delta
    \epsilon | Epsilon
    \varepsilon | Epsilon arrondi
    \zeta | Zêta
    \eta | Êta
    \theta | Thêta
    \vartheta | Thêta cursif
    \iota | Iota
    \kappa | Kappa
    \lambda | Lambda
    \mu | Mu
    \nu | Nu
    \xi | Xi
    \pi | Pi
    \rho | Rhô
    \sigma | Sigma
    \tau | Tau
    \upsilon | Upsilon
    \phi | Phi
    \varphi | Phi cursif
    \chi | Khi
    \psi | Psi
    \omega | Oméga
    \Gamma | Gamma majuscule
    \Delta | Delta majuscule
    \Theta | Thêta majuscule
    \Lambda | Lambda majuscule
    \Xi | Xi majuscule
    \Pi | Pi majuscule
    \Sigma | Sigma majuscule
    \Phi | Phi majuscule
    \Psi | Psi majuscule
    \Omega | Oméga majuscule`),
  Opérateurs: palette(String.raw`
    \sum_{#?}^{#?} | Somme
    \prod_{#?}^{#?} | Produit
    \int_{#?}^{#?} | Intégrale
    \int #? | Intégrale sans bornes
    \iint_{#?} | Intégrale double
    \oint_{#?} | Intégrale curviligne
    \lim_{#?\to #?} | Limite
    \partial | Dérivée partielle
    \differentialD | Différentielle
    \nabla | Nabla
    \pm | Plus ou moins
    \mp | Moins ou plus
    \times | Multiplié par
    \div | Divisé par
    \cdot | Point médian
    \circ | Rond
    \oplus | Somme directe
    \otimes | Produit tensoriel
    \wedge | Et, produit vectoriel
    \vee | Ou
    \neg | Non
    \sin | Sinus
    \cos | Cosinus
    \tan | Tangente
    \ln | Logarithme népérien
    \log | Logarithme
    \exp | Exponentielle
    \max | Maximum
    \min | Minimum
    \det | Déterminant`),
  Relations: palette(String.raw`
    = | Égal
    \neq | Différent de
    < | Inférieur
    > | Supérieur
    \leq | Inférieur ou égal
    \geq | Supérieur ou égal
    \ll | Très inférieur
    \gg | Très supérieur
    \approx | Environ égal
    \equiv | Équivalent, congru
    \sim | Semblable
    \simeq | Asymptotiquement égal
    \cong | Isomorphe
    \propto | Proportionnel
    \perp | Perpendiculaire
    \parallel | Parallèle
    \mid | Divise, tel que
    \nmid | Ne divise pas
    \forall | Pour tout
    \exists | Il existe
    \nexists | Il n'existe pas
    \therefore | Donc
    \because | Parce que`),
  Flèches: palette(String.raw`
    \to | Vers la droite
    \leftarrow | Vers la gauche
    \leftrightarrow | Dans les deux sens
    \uparrow | Vers le haut
    \downarrow | Vers le bas
    \Rightarrow | Implique
    \Leftarrow | Est impliqué par
    \Leftrightarrow | Équivaut à
    \mapsto | Associe
    \longrightarrow | Longue flèche
    \Longrightarrow | Longue implication
    \hookrightarrow | Injection
    \twoheadrightarrow | Surjection
    \rightleftharpoons | Équilibre
    \nearrow | Croissant
    \searrow | Décroissant
    \xrightarrow{#?} | Flèche avec texte
    \overrightarrow{#0} | Vecteur long`),
  'Fractions et racines': palette(String.raw`
    \frac{#0}{#?} | Fraction
    \frac{\partial #?}{\partial #?} | Dérivée partielle
    \frac{\differentialD #?}{\differentialD #?} | Dérivée
    \sqrt{#0} | Racine carrée
    \sqrt[#?]{#0} | Racine n-ième
    \binom{#?}{#?} | Coefficient binomial
    #@^{#?} | Exposant
    #@_{#?} | Indice
    #@_{#?}^{#?} | Indice et exposant
    \left(#0\right) | Parenthèses
    \left[#0\right] | Crochets
    \left\{#0\right\} | Accolades
    \left|#0\right| | Valeur absolue
    \left\Vert #0\right\Vert | Norme
    \left\langle #0\right\rangle | Chevrons
    \left\lfloor #0\right\rfloor | Partie entière
    \overline{#0} | Barre
    \hat{#0} | Chapeau
    \tilde{#0} | Tilde
    \dot{#0} | Point
    \ddot{#0} | Deux points
    \underbrace{#0}_{#?} | Accolade dessous`),
  Matrices: palette(String.raw`
    \begin{pmatrix}#? & #?\\ #? & #?\end{pmatrix} | Matrice 2 × 2
    \begin{pmatrix}#? & #? & #?\\ #? & #? & #?\\ #? & #? & #?\end{pmatrix} | Matrice 3 × 3
    \begin{bmatrix}#? & #?\\ #? & #?\end{bmatrix} | Matrice entre crochets
    \begin{vmatrix}#? & #?\\ #? & #?\end{vmatrix} | Déterminant
    \begin{pmatrix}#?\\ #?\end{pmatrix} | Vecteur colonne
    \begin{pmatrix}#? & #?\end{pmatrix} | Vecteur ligne
    \begin{cases}#? & #?\\ #? & #?\end{cases} | Cas
    \begin{aligned}#? & =#?\\ & =#?\end{aligned} | Lignes alignées
    \cdots | Points horizontaux
    \vdots | Points verticaux
    \ddots | Points diagonaux`),
  Ensembles: palette(String.raw`
    \mathbb{N} | Entiers naturels
    \mathbb{Z} | Entiers relatifs
    \mathbb{Q} | Rationnels
    \mathbb{R} | Réels
    \mathbb{C} | Complexes
    \in | Appartient à
    \notin | N'appartient pas à
    \ni | Contient
    \subset | Inclus dans
    \subseteq | Inclus ou égal
    \supset | Contient l'ensemble
    \supseteq | Contient ou égal
    \cup | Union
    \cap | Intersection
    \setminus | Privé de
    \emptyset | Ensemble vide
    \bigcup_{#?}^{#?} | Union sur
    \bigcap_{#?}^{#?} | Intersection sur
    \left\{#?\mid #?\right\} | Ensemble défini par`),
}

/** L'aperçu d'un symbole, où des carrés montrent les cases à remplir. */
export const symbolPreview = (latex: string) => latex.replace(/#[0?@]/g, '{\\square}')

/** Une équation simple par commande et par symbole, pour savoir quels fichiers LaTeX livrer. */
export const trialMath = () => [
  ...Object.values(PALETTES)
    .flat()
    .map(({ latex }) => latex.replace(/#[0?@]/g, 'x')),
  String.raw`\mathbf{x1}\mathit{x}\mathsf{x}\mathtt{x}\mathcal{L}\mathfrak{g}\boldsymbol{\alpha+1}\mathrm{x}\text{œuvre}`,
  String.raw`\exponentialE^{\imaginaryI x}+f^{\doubleprime}+\hbar\square\nsubseteq A^{B^{C}}\widehat{xyz}\boxed{x}\Bigg(\bmod{3}`,
]
