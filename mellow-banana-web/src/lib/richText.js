/** Text formatting rules: see <RichText>. */

const HEADING = /^#{1,3}\s+/
const BULLET = /^\s*[-•]\s+/

/**
 * Splits text into its blocks: paragraphs, subtitles and lists.
 * Every line is its own paragraph — pressing Enter once is enough to start a
 * new one, as people expect; blank lines are just extra space and ignored.
 * Consecutive "- " lines group into one list.
 */
export function parseBlocks(text) {
  const out = []
  for (const raw of (text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/[\s ]+$/, '')
    if (!line.trim()) continue
    if (HEADING.test(line)) out.push({ type: 'heading', text: line.replace(HEADING, '') })
    else if (BULLET.test(line)) {
      const last = out[out.length - 1]
      const item = line.replace(BULLET, '')
      if (last?.type === 'list') last.items.push(item)
      else out.push({ type: 'list', items: [item] })
    } else out.push({ type: 'p', text: line.trim() })
  }
  return out
}
