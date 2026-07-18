import { readFile } from 'fs/promises'
import { basename, extname } from 'path'
import mammoth from 'mammoth'
import { DocumentFile } from '../../shared/types'
import { log } from '../logger'
import { extractOoxmlMeta } from './docx/ooxmlEnrich'
import { enrichMammothHtml } from './docx/normalizeHtml'

const DOCX_STYLE_MAP = [
  "p[style-name='Heading 1'] => h1:fresh",
  "p[style-name='Heading 2'] => h2:fresh",
  "p[style-name='Heading 3'] => h3:fresh",
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
  "r[style-name='Strong'] => strong",
  "p[style-name='Quote'] => blockquote:fresh",
  "p[style-name='Block Text'] => blockquote:fresh"
]

export function isDocxPath(filePath: string): boolean {
  return extname(filePath).toLowerCase() === '.docx'
}

export function isLegacyDocPath(filePath: string): boolean {
  return extname(filePath).toLowerCase() === '.doc'
}

export interface DocxImportResult {
  document: DocumentFile
  docxBase64: string
}

/**
 * Convert a .docx file to enriched HTML TipTap can edit, plus raw base64 for Original layout preview.
 */
export async function importDocxFile(filePath: string): Promise<DocxImportResult> {
  const buffer = await readFile(filePath)

  const [mammothResult, ooxmlMeta] = await Promise.all([
    mammoth.convertToHtml(
      { buffer },
      {
        styleMap: DOCX_STYLE_MAP,
        convertImage: mammoth.images.imgElement(async (image) => {
          const imageBuffer = await image.read('base64')
          return {
            src: `data:${image.contentType};base64,${imageBuffer}`
          }
        })
      }
    ),
    extractOoxmlMeta(buffer).catch((err) => {
      log.info('ooxml enrich skipped', err instanceof Error ? err.message : String(err))
      return { paragraphs: [], images: [] }
    })
  ])

  if (mammothResult.messages.length) {
    log.info(
      'docx import notes',
      mammothResult.messages.map((m) => m.message).join('; ')
    )
  }

  const rawHtml = (mammothResult.value || '').trim() || '<p></p>'
  const html = enrichMammothHtml(rawHtml, ooxmlMeta.paragraphs, ooxmlMeta.images)
  const title = basename(filePath).replace(/\.docx$/i, '') || 'Imported Document'

  return {
    document: {
      version: 1,
      title,
      content: html,
      updatedAt: new Date().toISOString()
    },
    docxBase64: buffer.toString('base64')
  }
}
