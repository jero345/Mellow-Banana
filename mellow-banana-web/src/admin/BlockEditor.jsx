import { useEffect, useRef } from 'react'
import { BiInput, Checkbox, ListEditor, MediaInput, Select } from './ui'
import { LAYOUTS, blankMedia, layoutOf, makeBlock, mediaOf, slotSize } from './blocks'
import { isVideo, measureMedia } from '../lib/media'

/*
  Editing one case-study block. The layouts mirror <CaseBlock> on the site:
  the client picks a layout from little diagrams, then fills each slot with
  an image or a video.
*/

const ASPECTS = {
  '16/9': 'Panorámica 16:9',
  '21/9': 'Cine 21:9',
  '4/3': 'Horizontal 4:3',
  '4/5': 'Vertical 4:5',
  '1/1': 'Cuadrada 1:1',
  original: 'Tamaño original (sin recortar)',
  auto: 'Automático: misma altura, sin recortar (recomendado)',
}
// Stored as 'original' either way; for rows of several it means "automatic".
const options = (keys) =>
  keys.map((key) => ({ value: key === 'auto' ? 'original' : key, label: ASPECTS[key] }))

/** A miniature of the layout, drawn with the same grid the site uses. */
function Diagram({ id }) {
  const cell = 'rounded-[2px] bg-current'
  const box = 'grid h-9 w-14 gap-[3px]'
  switch (id) {
    case 'full':
      return <div className={box}><span className={cell} /></div>
    case 'duo':
      return <div className={`${box} grid-cols-2`}><span className={cell} /><span className={cell} /></div>
    case 'trio':
      return <div className={`${box} grid-cols-3`}><span className={cell} /><span className={cell} /><span className={cell} /></div>
    case 'split':
      return <div className={`${box} grid-cols-3`}><span className={`${cell} col-span-2`} /><span className={cell} /></div>
    case 'stack-left':
      return (
        <div className={`${box} grid-cols-2 grid-rows-2`}>
          <span className={`${cell} row-span-2`} /><span className={cell} /><span className={cell} />
        </div>
      )
    case 'stack-right':
      return (
        <div className={`${box} grid-cols-2 grid-rows-2`}>
          <span className={cell} /><span className={`${cell} col-start-2 row-span-2 row-start-1`} /><span className={cell} />
        </div>
      )
    default:
      return (
        <div className="flex h-9 w-14 flex-col justify-center gap-[3px]">
          <span className="h-[3px] w-full rounded bg-current" />
          <span className="h-[3px] w-4/5 rounded bg-current" />
          <span className="h-[3px] w-3/5 rounded bg-current" />
        </div>
      )
  }
}

function LayoutPicker({ value, onPick }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium tracking-wide text-neutral-600 uppercase">Distribución</legend>
      <div className="flex flex-wrap gap-2">
        {LAYOUTS.map((l) => {
          const active = l.id === value
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => onPick(l.id)}
              aria-pressed={active}
              className={`flex w-24 flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-[11px] leading-tight transition ${
                active
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-500 hover:text-neutral-800'
              }`}
            >
              <Diagram id={l.id} />
              <span className="text-center">{l.label}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function MediaFields({ label, size, value, onChange }) {
  const v = value ?? blankMedia()

  // Remember each file's pixel size: the site uses it to line rows up
  // without waiting for the files to load.
  const latest = useRef({ v, onChange })
  useEffect(() => {
    latest.current = { v, onChange }
  })
  useEffect(() => {
    if (!v.src || (v.w && v.h)) return
    let live = true
    measureMedia(v.src).then((dims) => {
      const { v: cur, onChange: change } = latest.current
      if (live && dims && cur.src === v.src) change({ ...cur, w: dims.w, h: dims.h })
    })
    return () => {
      live = false
    }
  }, [v.src, v.w, v.h])
  return (
    <div className="space-y-3 rounded-md border border-neutral-200 p-3">
      {size ? (
        <p className="rounded bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
          <strong>Tamaño recomendado:</strong> {size}
          {size.includes('sin recortar') ? '' : '. Si la imagen o el video tiene otra proporción, se recorta para llenar el recuadro.'}
        </p>
      ) : null}
      <MediaInput
        label={label}
        folder="projects"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        hint="Imagen (JPG, PNG, WebP) o video MP4 de menos de 50 MB. Las imágenes se optimizan solas al subirlas. Los videos se reproducen solos y en loop; arrancan en silencio (los navegadores no permiten sonido automático) y el visitante activa el sonido con un botón."
        value={v.src}
        onChange={(src) => onChange({ ...v, src, w: undefined, h: undefined })}
      />
      {isVideo(v.src) ? (
        <Checkbox
          label="Mostrar botón de sonido (desmárcalo si el video no tiene audio)"
          checked={v.sound !== false}
          onChange={(on) => onChange({ ...v, sound: on })}
        />
      ) : null}
      {isVideo(v.src) ? (
        <MediaInput
          label="Portada del video (opcional)"
          folder="projects"
          hint="Se ve mientras el video carga. Si no pones una, se usa el primer cuadro."
          value={v.poster ?? ''}
          onChange={(poster) => onChange({ ...v, poster })}
        />
      ) : null}
      <BiInput
        label="Descripción (texto alternativo)"
        hint="Describe la imagen o el video para lectores de pantalla y buscadores."
        value={v.alt}
        onChange={(alt) => onChange({ ...v, alt })}
      />
    </div>
  )
}

export default function BlockEditor({ block, onChange }) {
  const current = layoutOf(block)
  const layout = LAYOUTS.find((l) => l.id === current)

  const pick = (id) => {
    if (id === current) return
    const next = makeBlock(id, block)
    const kept = id === 'text' ? 0 : LAYOUTS.find((l) => l.id === id).slots.length
    const lost =
      block.kind === 'text'
        ? (block.copy ?? []).some((p) => p.es || p.en)
        : mediaOf(block).filter((m) => m?.src).length > kept
    if (lost && !window.confirm('Con esta distribución se pierde parte del contenido de este bloque. ¿Continuar?')) return
    onChange(next)
  }

  const setItem = (i, item) => onChange({ ...block, items: block.items.map((it, j) => (j === i ? item : it)) })

  return (
    <div className="space-y-5">
      <LayoutPicker value={current} onPick={pick} />

      {block.kind === 'text' ? (
        <>
          <BiInput
            label="Título (opcional)"
            hint="Va a la izquierda, con los párrafos a la derecha."
            value={block.title}
            onChange={(title) => onChange({ ...block, title })}
          />
          <ListEditor
            items={block.copy}
            onChange={(copy) => onChange({ ...block, copy })}
            create={() => ({ es: '', en: '' })}
            addLabel="Agregar párrafo"
            itemLabel={(_, i) => `Párrafo ${i + 1}`}
            render={(para, set) => <BiInput label="Texto" multiline rich rows={6} value={para} onChange={set} />}
          />
        </>
      ) : null}

      {block.kind === 'full' ? (
        <>
          <Select
            label="Formato"
            value={block.fit ?? 'original'}
            onChange={(fit) => onChange({ ...block, fit })}
            options={options(['original', '16/9', '21/9', '4/3'])}
          />
          <MediaFields
            label="Imagen o video"
            size={slotSize(block, 0)}
            value={block}
            onChange={(media) => onChange({ ...block, ...media })}
          />
        </>
      ) : null}

      {['duo', 'trio', 'split'].includes(block.kind) ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label={block.kind === 'split' ? 'Formato de la grande' : 'Formato'}
            hint={
              (block.aspect ?? 'original') === 'original'
                ? 'Sube las imágenes en el tamaño que las tengas: quedan alineadas solas.'
                : 'Todas se recortan a este formato.'
            }
            value={block.aspect ?? 'original'}
            onChange={(aspect) => onChange({ ...block, aspect })}
            options={options(block.kind === 'split' ? ['auto', '4/3', '16/9', '1/1'] : ['auto', '4/5', '1/1', '4/3', '16/9'])}
          />
          {block.kind === 'split' ? (
            <Select
              label="La grande va a la"
              value={block.bias === 'right' ? 'right' : 'left'}
              onChange={(bias) => onChange({ ...block, bias })}
              options={[
                { value: 'left', label: 'Izquierda' },
                { value: 'right', label: 'Derecha' },
              ]}
            />
          ) : null}
        </div>
      ) : null}

      {block.items && block.kind !== 'text' ? (
        <div className={`grid gap-4 ${block.items.length > 2 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {block.items.map((item, i) => (
            <MediaFields
              key={i}
              label={layout?.slots[i] ?? `Espacio ${i + 1}`}
              size={slotSize(block, i)}
              value={item}
              onChange={(next) => setItem(i, next)}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
