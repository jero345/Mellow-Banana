/** Case-study block layouts, as the admin offers them (see <CaseBlock> for how they render). */

/** Every layout the client can choose, with the slots each one has. */
export const LAYOUTS = [
  { id: 'full', label: 'Una grande', slots: ['Imagen o video'] },
  { id: 'duo', label: 'Dos a la mitad', slots: ['Izquierda', 'Derecha'] },
  { id: 'stack-left', label: 'Alta + dos apiladas', slots: ['Alta (izquierda)', 'Arriba', 'Abajo'] },
  { id: 'stack-right', label: 'Dos apiladas + alta', slots: ['Alta (derecha)', 'Arriba', 'Abajo'] },
  { id: 'split', label: 'Grande + pequeña', slots: ['Grande', 'Pequeña'] },
  { id: 'trio', label: 'Tres', slots: ['Izquierda', 'Centro', 'Derecha'] },
  { id: 'text', label: 'Texto', slots: [] },
]

export const layoutOf = (block) =>
  block.kind === 'stack' ? `stack-${block.side === 'right' ? 'right' : 'left'}` : block.kind

export const layoutLabel = (block) => LAYOUTS.find((l) => l.id === layoutOf(block))?.label ?? block.kind

export const blankMedia = () => ({ src: '', alt: { es: '', en: '' } })

/** The media a block holds, in slot order. */
export const mediaOf = (block) =>
  block.kind === 'full' ? [{ src: block.src, alt: block.alt, poster: block.poster, sound: block.sound }] : (block.items ?? [])

/** A new block in the given layout, carrying over whatever media fits. */
export function makeBlock(id, from = null) {
  const media = from ? mediaOf(from).filter((m) => m?.src) : []
  const fill = (n) => Array.from({ length: n }, (_, i) => media[i] ?? blankMedia())

  switch (id) {
    case 'text':
      return { kind: 'text', title: { es: '', en: '' }, copy: [{ es: '', en: '' }] }
    case 'full':
      return { kind: 'full', fit: '16/9', ...fill(1)[0] }
    case 'duo':
      return { kind: 'duo', aspect: '4/5', items: fill(2) }
    case 'trio':
      return { kind: 'trio', aspect: '4/5', items: fill(3) }
    case 'split':
      return { kind: 'split', aspect: '4/3', bias: 'left', items: fill(2) }
    case 'stack-left':
    case 'stack-right':
      return { kind: 'stack', side: id === 'stack-right' ? 'right' : 'left', items: fill(3) }
    default:
      return null
  }
}

/*
  Recommended upload size for each slot, worked out from the shape the site
  gives it (see <CaseBlock>). Sizes allow for sharp display on 2x screens.
*/
const SHAPES = {
  '16/9': [16 / 9, 'horizontal 16:9'],
  '21/9': [21 / 9, 'panorámica 21:9'],
  '4/3': [4 / 3, 'horizontal 4:3'],
  '4/5': [4 / 5, 'vertical 4:5'],
  '1/1': [1, 'cuadrada 1:1'],
}
// The small slot of a 66/33 block is as tall as the big one: half its ratio.
const SPLIT_SMALL = { '4/3': [2 / 3, 'vertical 2:3'], '16/9': [8 / 9, 'casi cuadrada 8:9'], '1/1': [1 / 2, 'vertical 1:2'] }

const round = (n) => Math.round(n / 50) * 50
const px = ([r, name], long) =>
  `${r >= 1 ? long : round(long * r)} × ${r >= 1 ? round(long / r) : long} px (${name})`
const free = (min) => `Mínimo ${min} px de ancho; se muestra en su propia proporción, sin recortar.`

/** The size to ask for in slot `i` of `block`. */
export function slotSize(block, i) {
  switch (block.kind) {
    case 'full':
      return SHAPES[block.fit] ? px(SHAPES[block.fit], 2400) : free(2400)
    case 'duo':
      return SHAPES[block.aspect] ? px(SHAPES[block.aspect], 1500) : free(1500)
    case 'trio':
      return SHAPES[block.aspect] ? px(SHAPES[block.aspect], 1200) : free(1200)
    case 'stack':
      return i === 0 ? px(SHAPES['4/5'], 1500) : px([8 / 5, 'horizontal 16:10'], 1600)
    case 'split':
      if (!SHAPES[block.aspect]) return free(i === 0 ? 1800 : 1000)
      return i === 0 ? px(SHAPES[block.aspect], 1800) : px(SPLIT_SMALL[block.aspect], 1500)
    default:
      return null
  }
}
