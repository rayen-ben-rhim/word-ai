import { ipcMain, dialog, BrowserWindow } from 'electron'
import { readFile, writeFile } from 'fs/promises'
import { basename, extname } from 'path'
import { DocumentFile } from '../../shared/types'
import { ensureWordaiExtension, isValidDocumentFile } from './context'
import { importDocxFile, isDocxPath, isLegacyDocPath } from './docxImport'
import { log } from '../logger'

export function registerFilesIpc(): void {
  ipcMain.handle('files:new', async () => {
    return {
      path: null,
      document: {
        version: 1,
        title: 'Untitled',
        content: '',
        updatedAt: new Date().toISOString()
      } satisfies DocumentFile
    }
  })

  ipcMain.handle('files:open', async (event, options?: { docxOnly?: boolean }) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(win!, {
      title: options?.docxOnly ? 'Import Word Document' : 'Open Document',
      filters: options?.docxOnly
        ? [
            { name: 'Word Documents', extensions: ['docx'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        : [
            { name: 'Documents', extensions: ['docx', 'wordai', 'json'] },
            { name: 'Word Documents', extensions: ['docx'] },
            { name: 'Word AI Documents', extensions: ['wordai', 'json'] },
            { name: 'All Files', extensions: ['*'] }
          ],
      properties: ['openFile']
    })
    if (result.canceled || !result.filePaths[0]) {
      return null
    }
    const path = result.filePaths[0]

    try {
      if (isLegacyDocPath(path)) {
        return {
          ok: false as const,
          error:
            'Legacy .doc files are not supported. Open the file in Microsoft Word or Google Docs and save/export as .docx, then import it here.'
        }
      }

      if (isDocxPath(path)) {
        const { document, docxBase64 } = await importDocxFile(path)
        // Imported Word files are editable immediately; save as .wordai (don't overwrite the .docx with JSON)
        return {
          ok: true as const,
          path: null,
          document,
          importedFrom: path,
          importedFormat: 'docx' as const,
          docxBase64
        }
      }

      const raw = await readFile(path, 'utf8')
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        log.error('files:open invalid JSON', path)
        return {
          ok: false as const,
          error:
            'Could not open this file. Use a .docx Word document or a .wordai file from this app.'
        }
      }

      if (!isValidDocumentFile(parsed)) {
        log.error('files:open invalid document shape', path)
        return {
          ok: false as const,
          error: 'This file is not a valid Word AI document (.wordai).'
        }
      }

      const document: DocumentFile = { ...parsed }
      if (!document.title) {
        document.title = basename(path).replace(/\.(wordai|json)$/i, '')
      }
      return { ok: true as const, path, document }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      log.error('files:open failed', message)
      return { ok: false as const, error: `Could not open file: ${message}` }
    }
  })

  ipcMain.handle(
    'files:save',
    async (
      event,
      payload: { path: string | null; document: DocumentFile; saveAs?: boolean }
    ) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      let path = payload.path

      // Never write JSON into a .docx path
      if (path && extname(path).toLowerCase() === '.docx') {
        path = null
      }

      if (!path || payload.saveAs) {
        const result = await dialog.showSaveDialog(win!, {
          title: 'Save Document',
          defaultPath: `${payload.document.title || 'Untitled'}.wordai`,
          filters: [{ name: 'Word AI Documents', extensions: ['wordai'] }]
        })
        if (result.canceled || !result.filePath) {
          return null
        }
        path = ensureWordaiExtension(result.filePath)
      }

      const toWrite: DocumentFile = {
        ...payload.document,
        updatedAt: new Date().toISOString()
      }
      await writeFile(path, JSON.stringify(toWrite, null, 2), 'utf8')
      return { path, document: toWrite }
    }
  )
}
