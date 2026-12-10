import { Fragment } from 'react'
import { parseBlocks } from '../lib/richText'

/**
 * Renders the light formatting the client writes in the admin:
 *
 *   a blank line          → new paragraph
 *   a single line break   → line break
 *   # Subtitle            → a subtitle line
 *   - item                → a bulleted list (every line of the paragraph)
 *   **bold**  *italic*
 *
 * Built from React elements, never injected HTML.
 */

function inline(text, keyBase) {
  // **bold** first, then *italic* inside what is left.
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
    const key = `${keyBase}-${i}`
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key} className="font-semibold text-white">{part.slice(2, -2)}</strong>
    return (
      <Fragment key={key}>
        {part.split(/(\*[^*\s][^*]*\*)/g).map((bit, j) =>
          /^\*[^*\s][^*]*\*$/.test(bit) ? <em key={j}>{bit.slice(1, -1)}</em> : bit,
        )}
      </Fragment>
    )
  })
}

function lines(text, keyBase) {
  return text.split('\n').map((line, i, all) => (
    <Fragment key={i}>
      {inline(line, `${keyBase}-${i}`)}
      {i < all.length - 1 ? <br /> : null}
    </Fragment>
  ))
}

/** One block of rich text. `pClass` styles paragraphs and list items. */
export function RichBlock({ block, pClass = '' }) {
  if (block.type === 'heading') return <h3 className="text-lead text-white">{inline(block.text, 'h')}</h3>
  if (block.type === 'list')
    return (
      <ul className={`list-disc space-y-1 pl-5 ${pClass}`}>
        {block.items.map((item, i) => (
          <li key={i}>{inline(item, `li-${i}`)}</li>
        ))}
      </ul>
    )
  return <p className={pClass}>{lines(block.text, 'p')}</p>
}

export default function RichText({ text, className = 'space-y-5', pClass = '' }) {
  return (
    <div className={className}>
      {parseBlocks(text).map((block, i) => (
        <RichBlock key={i} block={block} pClass={pClass} />
      ))}
    </div>
  )
}
