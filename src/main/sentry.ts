import * as Sentry from '@sentry/electron/main'
import { log } from './logger'

export function initMainSentry(): void {
  const dsn = process.env.SENTRY_DSN
  if (!dsn) {
    log.info('Sentry disabled (no SENTRY_DSN)')
    return
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || 'production'
  })
  log.info('Sentry initialized (main)')
}
