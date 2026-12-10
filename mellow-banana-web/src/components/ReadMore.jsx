import { useId, useLayoutEffect, useRef, useState } from 'react'
import { RichBlock } from './RichText'
import { useLang } from '../i18n/useLang'

/** Lines shown, at most, while collapsed. */
const MAX_LINES = 6

/**
 * Long copy, shortened: the first paragraph shows (up to MAX_LINES lines) and
 * "Ver más" opens the rest. Short copy shows whole, with no button.
 */
export default function ReadMore({ blocks, pClass = '' }) {
  const { t } = useLang()
  const id = useId()
  const inner = useRef(null)
  const first = useRef(null)
  const [open, setOpen] = useState(false)
  const [size, setSize] = useState({ collapsed: 0, full: 0, cut: false })

  useLayoutEffect(() => {
    const measure = () => {
      if (!inner.current || !first.current) return
      const lineHeight = parseFloat(getComputedStyle(first.current).lineHeight) || 24
      const firstHeight = first.current.offsetHeight
      const cap = Math.round(lineHeight * MAX_LINES)
      setSize({
        collapsed: Math.min(firstHeight, cap),
        full: inner.current.scrollHeight,
        cut: firstHeight > cap + 2,
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(inner.current)
    return () => ro.disconnect()
  }, [blocks])

  const long = size.full > size.collapsed + 8

  return (
    <div>
      <div
        id={id}
        className="relative overflow-hidden transition-[max-height] duration-700 ease-brand"
        style={{ maxHeight: !long ? undefined : open ? size.full : size.collapsed }}
      >
        <div ref={inner} className="space-y-5">
          {blocks.map((block, i) => (
            <div key={i} ref={i === 0 ? first : undefined}>
              <RichBlock block={block} pClass={pClass} />
            </div>
          ))}
        </div>
        {/* A paragraph cut mid-way fades out instead of stopping on a hard edge. */}
        {long && !open && size.cut ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-ink to-transparent" />
        ) : null}
      </div>

      {long ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={id}
          className="group mt-6 inline-flex items-center gap-3 text-meta text-white"
        >
          <span className="link-underline">{open ? t('project.readLess') : t('project.readMore')}</span>
          <span
            aria-hidden="true"
            className={`grid size-6 place-items-center rounded-full border border-white/50 text-sm leading-none transition-transform duration-500 ease-brand ${open ? 'rotate-45' : ''}`}
          >
            +
          </span>
        </button>
      ) : null}
    </div>
  )
}
