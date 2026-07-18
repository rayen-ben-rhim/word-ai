import { useEffect, useRef } from 'react'
import { renderAsync } from 'docx-preview'

interface DocxPreviewProps {
  base64: string
}

export function DocxPreview({ base64 }: DocxPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host || !base64) return

    let cancelled = false
    host.innerHTML = ''

    const run = async () => {
      try {
        const binary = atob(base64)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
        if (cancelled) return
        await renderAsync(buffer, host, undefined, {
          className: 'docx',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          renderFootnotes: true,
          useBase64URL: true
        })
      } catch (err) {
        if (!cancelled && host) {
          host.innerHTML = `<p style="padding:24px;color:#78716c;font-family:system-ui">Could not render original layout.</p>`
          console.error('docx-preview failed', err)
        }
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [base64])

  return <div ref={hostRef} className="docx-preview-root" />
}
