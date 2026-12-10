/** Media helpers shared by the site and the admin. */

export const isVideo = (url) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url ?? '')

const sizes = new Map()

/**
 * The pixel size of an image or video, read from the file itself.
 * Resolves to null if it cannot be read. Cached per URL.
 */
export function measureMedia(src) {
  if (!src) return Promise.resolve(null)
  if (!sizes.has(src)) {
    sizes.set(
      src,
      new Promise((resolve) => {
        if (isVideo(src)) {
          const v = document.createElement('video')
          v.preload = 'metadata'
          v.muted = true
          v.onloadedmetadata = () => resolve(v.videoWidth ? { w: v.videoWidth, h: v.videoHeight } : null)
          v.onerror = () => resolve(null)
          v.src = src
        } else {
          const img = new Image()
          img.onload = () => resolve(img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null)
          img.onerror = () => resolve(null)
          img.src = src
        }
      }),
    )
  }
  return sizes.get(src)
}
