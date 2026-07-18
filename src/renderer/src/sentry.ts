import * as Sentry from '@sentry/electron/renderer'

export function initRendererSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN || import.meta.env.SENTRY_DSN
  if (!dsn) return

  Sentry.init({
    dsn: String(dsn)
  })
}
