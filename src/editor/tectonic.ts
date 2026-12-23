/** Ces polices n'existent que dans l'ancien codage : le document le garde. */
const OLD_FONTS =
  /^[^%\n]*\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^{}]*\b(times|mathptmx|newtx\w*|helvet|palatino|mathpazo|newpx\w*|charter|XCharter|bookman|courier|fourier|kpfonts|utopia|avant|chancery|mathdesign)\b/m

/** Les signes que l'ancien codage range ailleurs qu'Unicode. Sans cela, ils manqueraient dans le PDF. */
const MOVED: Record<string, string> = {
  œ: '\\oe',
  Œ: '\\OE',
  Ÿ: '\\"Y',
  '’': '\\textquoteright',
  '‘': '\\textquoteleft',
  '“': '\\textquotedblleft',
  '”': '\\textquotedblright',
  '«': '\\guillemotleft',
  '»': '\\guillemotright',
  '–': '\\textendash',
  '—': '\\textemdash',
  '…': '\\textellipsis',
}

/**
 * Adapte un fichier `.tex` au moteur livré avec l'application, sans toucher au fichier de l'auteur :
 * - `biblatex` appelle d'ordinaire Biber, un programme à part que Tectonic ne contient pas : BibTeX le remplace ;
 * - Tectonic lit l'Unicode, et le codage T1 ferait disparaître « œ » ou « – ».
 */
export const forTectonic = (source: string): string => {
  const moved = Object.entries(MOVED).map(([character, command]) => `\\catcode\`${character}=13\\protected\\def${character}{${command}{}}`)
  return source
    .replace(/^([^%\n]*)\\usepackage\s*\[[^\]]*T1\]\s*\{fontenc\}/gm, (line, before) =>
      OLD_FONTS.test(source) ? `${line}${moved.join('')}` : before,
    )
    .replace(/\\usepackage\s*(?:\[([^\]]*)\])?\s*\{biblatex\}/g, (_, options = '') => {
      const kept = (options as string)
        .split(/,(?![^{]*\})/)
        .map((option) => option.trim())
        .filter((option) => option && !/^backend\s*=/.test(option))
      return `\\usepackage[${[...kept, 'backend=bibtex'].join(',')}]{biblatex}`
    })
}

/** Les fichiers `.bib` que cite le document, tels qu'il les nomme. */
export const bibliographyFiles = (source: string): string[] => [
  ...new Set(
    [...source.matchAll(/^[^%\n]*\\(?:bibliography|addbibresource)\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/gm)].flatMap(([, names]) =>
      names.split(',').map((name) => name.trim()),
    ),
  ),
]

/** Les fichiers que le préambule inclut, et les paquets que l'auteur a pu écrire lui-même. */
export const includedFiles = (source: string): string[] => {
  const preamble = source.split('\\begin{document}')[0]
  const names = (pattern: RegExp, extension: string) =>
    [...preamble.matchAll(pattern)].flatMap(([, list]) => list.split(',').map((name) => name.trim()).filter(Boolean).map((name) => (name.endsWith(extension) ? name : name + extension)))
  return [
    ...names(/^[^%\n]*\\documentclass\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/gm, '.cls'),
    ...names(/^[^%\n]*\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/gm, '.sty'),
    ...names(/^[^%\n]*\\input\s*\{([^{}]*)\}/gm, '.tex'),
  ]
}
