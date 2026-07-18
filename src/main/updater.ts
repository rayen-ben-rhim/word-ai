import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import { log } from './logger'

export function setupAutoUpdater(): void {
  if (!app.isPackaged) {
    log.info('Auto-updater skipped (dev build)')
    return
  }

  autoUpdater.logger = log
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('error', (err) => {
    log.error('autoUpdater error', err)
  })

  autoUpdater.on('update-available', (info) => {
    log.info('Update available', info.version)
  })

  autoUpdater.on('update-downloaded', (info) => {
    log.info('Update downloaded', info.version)
  })

  void autoUpdater.checkForUpdatesAndNotify().catch((err) => {
    log.error('checkForUpdatesAndNotify failed', err)
  })
}
