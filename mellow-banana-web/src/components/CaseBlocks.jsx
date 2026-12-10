import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import Reveal from './Reveal'
import RevealImage from '../motion/RevealImage'
import { EASE, DUR } from '../motion/tokens'
import { useReveal } from '../motion/useReveal'
import { useLang } from '../i18n/useLang'
import RichText from './RichText'
import { isVideo, measureMedia } from '../lib/media'

/**
 * Renders one entry of a project's `blocks` array — the case study is data,
 * not markup, and the client composes it from the admin.
 *
 * The system follows koto.com's case pages: a single column of media blocks
 * set tight together (8px gaps, small radius), broken by text blocks with a
 * title on the left and copy on the right. Every media slot takes an image or
 * a video (looping, playing only while on screen, with a sound button).
 *
 * Block shapes:
 *   { kind: 'text',  title?, copy: [{es,en}] }
 *   { kind: 'full',  src, alt, fit?: 'original' | '16/9' | '21/9' | '4/3' }
 *   { kind: 'duo',   items: [a, b],    aspect? }   two halves
 *   { kind: 'stack', items: [tall, a, b], side: 'left' | 'right' }
 *   { kind: 'split', items: [big, small], bias?: 'left' | 'right', aspect? }   66 / 33
 *   { kind: 'trio',  items: [a, b, c], aspect? }
 *
 * `aspect` is a ratio such as '4/5' (every slot cropped to it), or 'original'
 * — automatic: each file keeps its own shape, uncropped, and the slots of a
 * row are sized so they all come out the same height. Blocks saved before
 * these options existed have none, and are automatic.
 *
 * Media items may carry their pixel size (`w`, `h`), stored by the admin;
 * without it the size is read from the file.
 */

const ratio = (aspect) => (aspect && aspect !== 'original' ? String(aspect).replace('/', ' / ') : null)

/** Shape assumed while a file's size is still unknown. */
const FALLBACK_RATIO = 4 / 3

/** Width / height of each item: from its stored size, else read from the file. */
function useRatios(items) {
  const [read, setRead] = useState({})
  const key = items.map((it) => it?.src ?? '').join('|')

  useEffect(() => {
    let live = true
    for (const item of items) {
      if (!item?.src || (item.w && item.h)) continue
      measureMedia(item.src).then((size) => {
        if (live && size) setRead((r) => ({ ...r, [item.src]: size.w / size.h }))
      })
    }
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return items.map((item) =>
    item?.w && item?.h ? item.w / item.h : (read[item?.src] ?? FALLBACK_RATIO),
  )
}

/** Fired when a clip turns its sound on, so any other clip with sound goes quiet. */
const SOUND_EVENT = 'mb:clip-sound'

const iconButton =
  'grid size-8 place-items-center rounded-full border border-white/50 bg-black/25 text-white backdrop-blur-sm transition-opacity duration-500 ease-brand hover:bg-black/50'

/**
 * A looping clip that only plays while on screen. It starts muted — browsers
 * refuse autoplay with sound — and the sound button turns its audio on; one
 * clip is heard at a time.
 */
function Clip({ src, poster, label, sound = true }) {
  const { t } = useLang()
  const box = useRef(null)
  const video = useRef(null)
  const reduced = useReducedMotion()
  const onScreen = useInView(box, { amount: 0.25 })
  // Reduced motion: nothing moves until the visitor presses play.
  const [paused, setPaused] = useState(!!reduced)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const v = video.current
    if (!v) return
    if (onScreen && !paused) {
      // An AbortError only means a pause() cut the play() short (a quick
      // scroll past): ignore it. Blocked autoplay shows the play button instead.
      v.play().catch((e) => {
        if (e?.name === 'NotAllowedError') setPaused(true)
      })
    } else v.pause()
  }, [onScreen, paused])

  // `muted` as a JSX attribute only sets the initial state, so drive the property.
  useEffect(() => {
    if (video.current) video.current.muted = muted
  }, [muted])

  useEffect(() => {
    const quiet = (e) => {
      if (e.detail !== video.current) setMuted(true)
    }
    window.addEventListener(SOUND_EVENT, quiet)
    return () => window.removeEventListener(SOUND_EVENT, quiet)
  }, [])

  const toggleSound = () => {
    if (muted) {
      window.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: video.current }))
      setPaused(false)
    }
    setMuted((m) => !m)
  }

  return (
    <div ref={box} className="group/clip relative size-full">
      <video
        ref={video}
        // Without a poster, `#t=0.1` makes Safari paint the first frame.
        src={poster ? src : `${src}#t=0.1`}
        poster={poster || undefined}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={label || undefined}
        className="size-full object-cover"
      />
      {/* Bottom-left: the floating WhatsApp button owns the bottom-right corner. */}
      <div className="absolute bottom-3 left-3 flex flex-row-reverse gap-2">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? t('media.play') : t('media.pause')}
          className={`${iconButton} md:opacity-0 md:group-hover/clip:opacity-100 md:focus-visible:opacity-100`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="currentColor">
            {paused ? <path d="M8 5.5v13l10.5-6.5z" /> : <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />}
          </svg>
        </button>
        {/* Always visible: it is how visitors learn the clip has sound. */}
        {sound ? (
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={!muted}
            aria-label={muted ? t('media.unmute') : t('media.mute')}
            className={iconButton}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
              {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />}
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  )
}

/**
 * One media slot. With a ratio (or `fill`, for a cell whose height the grid
 * sets) the frame has a fixed shape and the file is cropped to it; with
 * 'original' the file keeps its own proportions.
 */
function Media({ item, aspect, fill = false, delay = 0, className = '' }) {
  const { f } = useLang()
  const ref = useRef(null)
  const visible = useReveal(ref)
  const reduced = useReducedMotion()
  const shape = ratio(aspect)
  const alt = f(item?.alt)

  if (!item?.src) return null

  // Images in their own shape keep the site's standard reveal.
  if (!shape && !fill && !isVideo(item.src)) {
    return <RevealImage src={item.src} alt={alt} drift={false} delay={delay} className={`rounded-lg bg-white/5 ${className}`} />
  }

  const body = isVideo(item.src) ? (
    <Clip src={item.src} poster={item.poster} label={alt} sound={item.sound !== false} />
  ) : (
    <motion.img
      src={item.src}
      alt={alt}
      loading="lazy"
      initial={reduced ? false : { scale: 1.06 }}
      animate={reduced ? undefined : { scale: visible ? 1 : 1.06 }}
      transition={{ duration: 1.5, ease: EASE, delay }}
      className="size-full object-cover"
    />
  )

  return (
    <div
      ref={ref}
      style={shape && !fill ? { aspectRatio: shape } : undefined}
      className={`relative overflow-hidden rounded-lg bg-white/5 ${fill ? 'size-full' : 'w-full'} ${className}`}
    >
      <motion.div
        className="size-full"
        initial={reduced ? false : { clipPath: 'inset(100% 0% 0% 0%)' }}
        animate={reduced ? undefined : { clipPath: visible ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }}
        transition={{ duration: DUR.slow, ease: EASE, delay }}
      >
        {body}
      </motion.div>
    </div>
  )
}

/** Title on the left, copy on the right, under a hairline. */
function TextBlock({ block }) {
  const { f } = useLang()
  const title = f(block.title)
  const copy = (block.copy ?? []).filter((para) => f(para)?.trim())
  // A text block left empty in the admin shows nothing, not a stray rule.
  if (!title?.trim() && !copy.length) return null

  return (
    <section className="my-10 grid gap-6 border-t border-hairline pt-6 md:my-16 md:grid-cols-2 md:gap-12 md:pt-8">
      <div>{title ? <Reveal as="h2" className="text-lead">{title}</Reveal> : null}</div>
      <div className="max-w-[58ch] space-y-5">
        {copy.map((para, i) => (
          <Reveal key={i} delay={i * 110}>
            <RichText text={f(para)} pClass="text-body text-white/80" />
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/**
 * One wide slot. Its frame always has a shape from the first render — the
 * file's own ratio when the format is "original" — so a video never starts as
 * a zero-height box (which kept it from ever revealing or playing).
 */
function FullBlock({ block }) {
  const [own] = useRatios([block])
  // Anything but a ratio ('original', legacy 'contain'…) means "its own shape".
  const fit = /^\d+\/\d+$/.test(block.fit ?? '') ? block.fit : own
  return <Media item={block} aspect={fit} />
}

/**
 * Automatic row: every file uncropped, all the same height. Each slot's width
 * is proportional to its file's shape (flex-grow = width / height), which is
 * exactly what makes the heights match. Stacked on small screens.
 */
function AutoRow({ items, step = 0.1 }) {
  const ratios = useRatios(items)
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      {items.map((item, i) =>
        item?.src ? (
          <div key={i} className="min-w-0 md:[flex:var(--grow)_1_0%]" style={{ '--grow': ratios[i] }}>
            <Media item={item} aspect={ratios[i]} delay={i * step} />
          </div>
        ) : null,
      )}
    </div>
  )
}

/**
 * Tall + two stacked, automatic. The tall slot takes the width that makes its
 * height equal the two stacked ones together, so nothing is cropped (bar the
 * 8px gap, trimmed from the tall one).
 */
function AutoStack({ items, right }) {
  const [tall, a, b] = items
  const [rt, ra, rb] = useRatios([tall, a, b])
  const stacked = [a, b].filter((it) => it?.src)
  const stackedRatios = [a?.src ? ra : null, b?.src ? rb : null].filter(Boolean)
  // Height of the stacked column per unit of its width.
  const perWidth = stackedRatios.reduce((sum, r) => sum + 1 / r, 0)
  const grow = perWidth ? rt * perWidth : 1

  return (
    <div className="flex flex-col gap-2 md:flex-row">
      {tall?.src ? (
        <div
          className={`min-w-0 md:[flex:var(--grow)_1_0%] ${right ? 'md:order-2' : ''}`}
          style={{ '--grow': grow }}
        >
          <Media item={tall} aspect={rt} className="md:aspect-auto! md:h-full" />
        </div>
      ) : null}
      {stacked.length ? (
        <div className="flex min-w-0 flex-col gap-2 md:[flex:1_1_0%]">
          {stacked.map((item, i) => (
            <Media key={i} item={item} aspect={stackedRatios[i]} delay={0.1 + i * 0.08} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default function CaseBlock({ block }) {
  const items = block.items ?? []

  switch (block.kind) {
    case 'text':
      return <TextBlock block={block} />

    case 'full':
      return <FullBlock block={block} />

    case 'duo':
    case 'trio': {
      const aspect = block.aspect ?? 'original'
      if (aspect === 'original') return <AutoRow items={items} step={block.kind === 'trio' ? 0.08 : 0.1} />
      return (
        <div className={`grid items-start gap-2 ${block.kind === 'trio' ? 'sm:grid-cols-2 md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {items.map((item, i) => (
            <Media key={i} item={item} aspect={aspect} delay={i * 0.1} />
          ))}
        </div>
      )
    }

    case 'stack':
      return <AutoStack items={items} right={block.side === 'right'} />

    case 'split': {
      const [big, small] = items
      const aspect = block.aspect ?? 'original'
      const right = block.bias === 'right'
      // Automatic: both uncropped and the same height; their shapes set the widths.
      if (aspect === 'original') return <AutoRow items={right ? [small, big] : [big, small]} step={0.12} />
      // A ratio: the big slot sets the height and the small one fills it.
      return (
        <div className="grid gap-2 md:grid-cols-3">
          <Media item={big} aspect={aspect} className={`md:col-span-2 ${right ? 'md:order-2' : ''}`} />
          {/* Absolute on desktop, so the small file's own height never stretches the row. */}
          <div className="relative aspect-[4/5] md:aspect-auto">
            <div className="absolute inset-0">
              <Media item={small} fill delay={0.12} />
            </div>
          </div>
        </div>
      )
    }

    default:
      return null
  }
}
