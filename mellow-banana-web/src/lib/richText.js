/** Text formatting rules: see <RichText>. */

/** Splits text into its blocks: paragraphs, subtitles and lists. */
export function parseBlocks(text) {
  const out = []
  for (const chunk of (text ?? '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/)) {
    const raw = chunk.replace(/^\n+|\n+$/g, '')
    if (!raw.trim()) continue
    const rows = raw.split('\n')
    // A subtitle may be followed directly by its paragraph, without a blank line.
    if (/^#{1,3}\s/.test(rows[0])) {
      out.push({ type: 'heading', text: rows[0].replace(/^#{1,3}\s+/, '') })
      const rest = rows.slice(1).join('\n')
      if (rest.trim()) out.push(...parseBlocks(rest))
    } else if (rows.every((r) => /^\s*[-•]\s+/.test(r))) {
      out.push({ type: 'list', items: rows.map((r) => r.replace(/^\s*[-•]\s+/, '')) })
    } else {
      out.push({ type: 'p', text: raw })
    }
  }
  return out
}
