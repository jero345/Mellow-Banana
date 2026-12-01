import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'motion/react'
import Reveal from './Reveal'
import RevealImage from '../motion/RevealImage'
import { EASE, DUR } from '../motion/tokens'
import { useReveal } from '../motion/useReveal'
import { useLang } from '../i18n/useLang'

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
 * `aspect` is a ratio such as '4/5', or 'original' to keep each file's own
 * shape. Blocks saved before these options existed have none, and keep the
 * original shape they always had.
 */

const isVideo = (url) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url ?? '')

const ratio = (aspect) => (aspect && aspect !== 'original' ? aspect.replace('/', ' / ') : null)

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

  return (
    <section className="my-10 grid gap-6 border-t border-hairline pt-6 md:my-16 md:grid-cols-2 md:gap-12 md:pt-8">
      <div>{title ? <Reveal as="h2" className="text-lead">{title}</Reveal> : null}</div>
      <div className="max-w-[58ch] space-y-5">
        {(block.copy ?? []).map((para, i) => (
          <Reveal key={i} delay={i * 110}>
            <p className="text-body text-white/80">{f(para)}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

export default function CaseBlock({ block }) {
  const items = block.items ?? []

  switch (block.kind) {
    case 'text':
      return <TextBlock block={block} />

    case 'full': {
      // Legacy blocks: `contain` meant "show it whole", i.e. its own shape.
      const fit = block.fit ?? 'original'
      return <Media item={block} aspect={fit} />
    }

    case 'duo':
      return (
        <div className="grid items-start gap-2 md:grid-cols-2">
          {items.map((item, i) => (
            <Media key={i} item={item} aspect={block.aspect ?? 'original'} delay={i * 0.1} />
          ))}
        </div>
      )

    case 'trio':
      return (
        <div className="grid items-start gap-2 sm:grid-cols-2 md:grid-cols-3">
          {items.map((item, i) => (
            <Media key={i} item={item} aspect={block.aspect ?? 'original'} delay={i * 0.08} />
          ))}
        </div>
      )

    case 'stack': {
      // The tall slot sets the row's height; the two others split it.
      const [tall, a, b] = items
      const right = block.side === 'right'
      return (
        <div className="grid gap-2 md:grid-cols-2 md:grid-rows-2">
          <Media item={tall} aspect="4/5" className={`md:row-span-2 ${right ? 'md:col-start-2 md:row-start-1' : ''}`} />
          {[a, b].map((item, i) => (
            <div
              key={i}
              className={`aspect-[16/10] min-h-0 md:aspect-auto ${right ? `md:col-start-1 ${i === 0 ? 'md:row-start-1' : 'md:row-start-2'}` : ''}`}
            >
              <Media item={item} fill delay={0.1 + i * 0.08} />
            </div>
          ))}
        </div>
      )
    }

    case 'split': {
      const [big, small] = items
      const aspect = block.aspect ?? 'original'
      const right = block.bias === 'right'
      // Original shapes: the two simply sit side by side, as they always did.
      if (aspect === 'original') {
        return (
          <div className="grid items-start gap-2 md:grid-cols-3">
            <Media item={big} aspect="original" className={`md:col-span-2 ${right ? 'md:order-2' : ''}`} />
            <Media item={small} aspect="original" delay={0.12} />
          </div>
        )
      }
      // A ratio: the big slot sets the height and the small one fills it.
      return (
        <div className="grid gap-2 md:grid-cols-3">
          <Media item={big} aspect={aspect} className={`md:col-span-2 ${right ? 'md:order-2' : ''}`} />
          <div className="aspect-[4/5] min-h-0 md:aspect-auto">
            <Media item={small} fill delay={0.12} />
          </div>
        </div>
      )
    }

    default:
      return null
  }
}
