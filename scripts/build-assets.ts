// Draws the profile's SVGs from the portfolio's own scenes, wordmark and colors. Needs Node 22.18+ and
// the portfolio checked out next to this repository, with its dependencies installed:
// node scripts/build-assets.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '..')
const PORTFOLIO = resolve(process.env.PORTFOLIO_DIR ?? join(ROOT, '../portifolio'))
const load = (path: string) => import(pathToFileURL(join(PORTFOLIO, path)).href)
const read = (path: string) => readFileSync(join(PORTFOLIO, path), 'utf8')

const { THEMES, THEME_IDS } = await load('src/theme/themes.ts')
const { WORDMARK } = await load('src/components/StartScreen/wordmark.ts')

const FONT = `'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace`
const CHARACTER = 0.6 // Width of a monospace character, in ems.

type Colors = Record<string, string>
const css = read('src/styles/global.css')
const colorsIn = (selector: string): Colors => {
  const block = css.slice(css.indexOf(selector)).match(/{([^}]*)}/)![1]
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+): (#\w{6})/g)].map(([, name, value]) => [name, value]))
}
const BASE = colorsIn('@theme')
const colorsOf = (theme: string): Colors => css.includes(`:root[data-theme='${theme}']`) ? { ...BASE, ...colorsIn(`:root[data-theme='${theme}']`) } : BASE

// Top, middle and bottom of the letters, as in .start-wordmark.
const WORDMARK_COLORS: Record<string, string[]> = {
  'tokyo-rain': ['accent', 'violet', 'secondary'],
  'aurora-fjord': ['accent', 'secondary', 'violet'],
  'ocean-sunset': ['warm', 'accent', 'secondary'],
  'cloud-sea': ['ink', 'warm', 'secondary'],
}

const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const round = (value: number) => +value.toFixed(3)

function save(path: string, content: string) {
  const file = join(ROOT, 'assets', path)
  mkdirSync(resolve(file, '..'), { recursive: true })
  writeFileSync(file, `${content}\n`)
  console.log(`assets/${path}`, `${(content.length / 1024).toFixed(1)} KB`)
}

const document = (width: number, height: number, label: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}"><title>${escape(label)}</title>${body}</svg>`

/* Header: the start screen, changing theme every 5 seconds with the diagonal ASCII sweep. */

const WIDTH = 896
const HEIGHT = 360
const HOLD = 5
const SWEEP = 0.5
const LOOP = HOLD * THEME_IDS.length

const DOTS: Record<string, number> = { '·': 0.24, '•': 0.5, '●': 0.88 }
const SCENE_OPACITY = 0.5

function mix(color: string, ground: string, amount: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16)
  return `#${[1, 3, 5].map((i) => Math.round(channel(color, i) * amount + channel(ground, i) * (1 - amount)).toString(16).padStart(2, '0')).join('')}`
}

/** One moment of a scene. Runs of equal dots become dashed lines whose dashes have no length, only round caps. */
function scene(theme: string, page: string) {
  const { meta, default: create } = THEMES[theme].piece
  const { cols, rows, palette } = meta
  const color = new Uint8Array(cols * rows)
  const lines: string[] = create()(8, { color }).split('\n')
  const visible = Math.ceil(HEIGHT / (WIDTH / cols))
  const top = Math.floor((rows - visible) * (theme === 'aurora-fjord' ? 0.4 : 0.5))
  const paths = new Map<string, string>()
  for (let y = 0; y < visible; y++) {
    const row = lines[y + top]
    const keyAt = (x: number) => DOTS[row[x]] ? `${color[(y + top) * cols + x]} ${DOTS[row[x]]}` : ''
    for (let x = 0, end = 0; x < cols; x = end) {
      const key = keyAt(x)
      for (end = x + 1; end < cols && keyAt(end) === key;) end++
      if (key) paths.set(key, `${paths.get(key) ?? ''}M${x} ${y}h${end - x - 1 || ''}.1`)
    }
  }
  const cell = WIDTH / cols
  return `<g transform="scale(${cell}) translate(.5 .5)" fill="none" stroke-linecap="round" stroke-dasharray="0 1">${[...paths].map(([key, d]) => {
    const [index, size] = key.split(' ')
    return `<path stroke="${mix(palette[+index], page, SCENE_OPACITY)}" stroke-width="${size}" d="${d}"/>`
  }).join('')}</g>`
}

function header() {
  const cell = 7.5
  const columns = WORDMARK.reduce((sum: number, { columns }: { columns: number }) => sum + columns, 0)
  const left = (WIDTH - columns * cell) / 2
  const top = 112
  let offset = 0
  const placed = WORDMARK.map((shape: { dots: string; lines: { d: string; x: number; y: number }[]; columns: number }) => {
    const x = offset
    offset += shape.columns
    return { ...shape, x }
  })
  const letters = placed.map(({ dots, x }: { dots: string; x: number }) => `<path transform="translate(${x})" d="${dots}"/>`).join('')
  const shadow = placed.map(({ lines, x }: { lines: { d: string; x: number; y: number }[]; x: number }) =>
    lines.map((line) => `<path transform="translate(${line.x + x} ${line.y})" d="${line.d}"/>`).join('')).join('')

  const prompt = '> Explorar o portfólio'
  const size = 14
  const promptWidth = prompt.length * size * CHARACTER
  const promptLeft = (WIDTH - promptWidth - 14) / 2
  const promptTop = 256

  const frames = THEME_IDS.map((theme: string) => {
    const colors = colorsOf(theme)
    const [first, middle, last] = WORDMARK_COLORS[theme].map((name) => colors[name])
    return `<g id="${theme}">
<linearGradient id="${theme}-ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="10"><stop stop-color="${first}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${last}"/></linearGradient>
<radialGradient id="${theme}-veil"><stop offset=".4" stop-color="${colors.page}" stop-opacity=".8"/><stop offset="1" stop-color="${colors.page}" stop-opacity="0"/></radialGradient>
<rect width="${WIDTH}" height="${HEIGHT}" fill="${colors.page}"/>
${scene(theme, colors.page)}
<rect x="-40" y="${top - 80}" width="${WIDTH + 80}" height="${12 * cell + 160}" fill="url(#${theme}-veil)"/>
<g transform="translate(${left} ${top}) scale(${cell})" fill="none"><use href="#letters" stroke="url(#${theme}-ink)" stroke-width=".47" stroke-linecap="round"/><use href="#shadow" stroke="${first}" stroke-width=".13" opacity=".4"/></g>
<rect x="${round(promptLeft - 12)}" y="${promptTop - 22}" width="${round(promptWidth + 38)}" height="34" fill="${colors.page}"/>
<text x="${round(promptLeft)}" y="${promptTop}" fill="${colors.ink}" font-size="${size}" textLength="${round(promptWidth)}" xml:space="preserve"><tspan fill="${colors.accent}">&gt;</tspan>${escape(prompt.slice(1))}</text>
<rect class="caret" x="${round(promptLeft + promptWidth + 5)}" y="${promptTop - 12}" width="8" height="15" fill="${colors.accent}"/>
</g>`
  })

  // The edge is the 45° line x + y = d. A half-plane moves with it while its content moves back, so only the edge travels.
  const start = -60
  const end = WIDTH + HEIGHT + 60
  const at = (seconds: number) => `${round(seconds / LOOP * 100)}%`
  const rows = [' .  : .   +  .  ', ': + * = # * + : ', '# % @ # % @ # % ', '. : + * = + : . ']
  const bandWidth = 176 * 12 * CHARACTER
  const band = rows.map((row, y) => `<text x="${round(-bandWidth / 2)}" y="${y * 14 - 17}" textLength="${round(bandWidth)}" xml:space="preserve">${row.repeat(11)}</text>`).join('')

  const sweeps = THEME_IDS.map((_: string, i: number) => {
    const theme = THEME_IDS[(i + 1) % THEME_IDS.length]
    const from = (i + 1) * HOLD - SWEEP
    const to = (i + 1) * HOLD
    const gone = Math.min(to + HOLD, LOOP)
    const move = (name: string, sign: number) => {
      const place = (d: number) => `transform:translate(${sign * d / 2}px,${sign * d / 2}px)`
      return `@keyframes ${name}${i}{0%,${at(from)}{${place(start)};animation-timing-function:cubic-bezier(.77,0,.175,1)}${to === LOOP ? '' : `${at(to)},`}100%{${place(end)}}}`
    }
    const show = `@keyframes show${i}{0%{visibility:hidden}${at(from)}{visibility:visible}${gone === LOOP ? '' : `${at(gone)}{visibility:hidden}`}100%{visibility:${gone === LOOP ? 'visible' : 'hidden'}}}`
    return {
      css: `${move('edge', 1)}${move('back', -1)}${show}.edge${i}{animation-name:edge${i}}.back${i}{animation-name:back${i}}.show${i}{animation:show${i} ${LOOP}s step-end infinite}`,
      body: `<g class="sweep show${i}"><g class="move edge${i}"><g clip-path="url(#half)"><g class="move back${i}"><use href="#${theme}"/></g></g><g transform="rotate(-45)" fill="${colorsOf(theme).accent}" font-size="12">${band}</g></g></g>`,
    }
  })

  const style = `text{font-family:${FONT};white-space:pre}.sweep{visibility:hidden}.move{animation:${LOOP}s linear infinite}${sweeps.map((sweep: { css: string }) => sweep.css).join('')}.caret{animation:caret .8s step-end infinite}@keyframes caret{50%{opacity:0}}@media (prefers-reduced-motion:reduce){.sweep{display:none}.caret{animation:none}}`

  return document(WIDTH, HEIGHT, 'gdsantana.dev: explorar o portfólio', `
<style>${style}</style>
<defs><g id="letters">${letters}</g><g id="shadow">${shadow}</g><clipPath id="half"><path d="M3000-3000L-3000 3000V-3000z"/></clipPath><clipPath id="frame"><rect width="${WIDTH}" height="${HEIGHT}" rx="6"/></clipPath>
${frames.slice(1).join('\n')}</defs>
<g clip-path="url(#frame)">${frames[0]}
${sweeps.map((sweep: { body: string }) => sweep.body).join('\n')}</g>
<rect x=".5" y=".5" width="${WIDTH - 1}" height="${HEIGHT - 1}" rx="5.5" fill="none" stroke="${BASE.rule}"/>`)
}

save('header.svg', header())

/* Everything below the header uses Tokyo Rain, the portfolio's default theme. */

const box = (width: number, height: number, fill: string, stroke: string) =>
  `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="3.5" fill="${fill}" stroke="${stroke}"/>`

const text = (value: string, x: number, y: number, size: number, fill: string) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-family="${FONT}" font-size="${size}" textLength="${round(value.length * size * CHARACTER)}">${escape(value)}</text>`

const SKILLS = { vue: 'Vue.js', react: 'React', javascript: 'JavaScript', typescript: 'TypeScript', node: 'Node.js', python: 'Python' }
Object.entries(SKILLS).forEach(([id, name], i) => {
  const color = BASE[['accent', 'secondary', 'info'][i % 3]]
  const width = Math.ceil(name.length * 12 * CHARACTER + 20)
  save(`skills/${id}.svg`, document(width, 26, name, box(width, 26, BASE.surface, mix(color, BASE.surface, 0.2)) + text(name, 10, 17, 12, color)))
})

const icon = (body: string) => `<svg x="14" y="13" width="14" height="14" viewBox="0 0 24 24">${body}</svg>`
const LINKS = {
  portfolio: ['gdsantana.dev', text('>', 16, 24.5, 14, BASE.accent)],
  linkedin: ['LinkedIn', `<text x="13" y="24.5" fill="${BASE.secondary}" font-family="${FONT}" font-size="13" font-weight="700">in</text>`],
  x: ['X', icon(`<path fill="${BASE.violet}" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/>`)],
  instagram: ['Instagram', icon(`<g fill="none" stroke="${BASE.accent}" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></g><circle cx="17.5" cy="6.5" r="1" fill="${BASE.accent}"/>`)],
}
for (const [id, [name, mark]] of Object.entries(LINKS)) {
  const width = Math.ceil(36 + name.length * 12 * CHARACTER + 14)
  save(`links/${id}.svg`, document(width, 40, name, box(width, 40, BASE.surface, BASE.rule) + mark + text(name, 36, 24, 12, BASE.ink)))
}

/** An ASCII drawing from the portfolio, centred in a panel. */
function panel(source: string, width: number, height: number, padding: number, stroke = BASE.rule) {
  const art = read(source).replace(/<!--.*?-->\s*/s, '')
  const label = art.match(/<title>(.*?)<\/title>/)![1]
  const inner = art
    .replace(/<title>.*?<\/title>/, '')
    .replace(/ (width|height|role|aria-label)="[^"]*"/g, (match, name, at) => at < art.indexOf('>') ? '' : match)
    .replace('<svg ', `<svg x="${padding}" y="${padding}" width="${width - padding * 2}" height="${height - padding * 2}" `)
  return document(width, height, label, box(width, height, BASE.page, stroke) + inner.trim())
}

save('projects/rato-music-bot.svg', panel('src/assets/projects/rato-music-bot-ascii.svg', 400, 225, 12))
save('projects/gppd.svg', panel('src/assets/projects/gppd-ascii.svg', 400, 225, 12))
save('projects/marvin.svg', panel('src/assets/projects/marvin-ascii.svg', 400, 225, 12))
save('companies/azion.svg', panel('src/assets/company-logos/azion-ascii.svg', 64, 64, 4, mix('#f97316', BASE.page, 0.4)))
save('companies/nelogica.svg', panel('src/assets/company-logos/nelogica-ascii.svg', 64, 64, 4))
save('companies/aligera.svg', panel('src/assets/company-logos/aligera-ascii.svg', 64, 64, 4))
