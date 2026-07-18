import { Minus, Plus } from 'lucide-react'

const ZOOM_STEPS = [50, 67, 75, 90, 100, 110, 125, 150, 175, 200] as const

export type ZoomLevel = (typeof ZOOM_STEPS)[number] | number

interface StatusBarProps {
  wordCount: number
  charCount: number
  zoom: number
  onZoomChange: (zoom: number) => void
  suggestHint: boolean
  suggestionsEnabled: boolean
  currentPage?: number
  pageCount?: number
}

function nearestStep(zoom: number): number {
  return ZOOM_STEPS.reduce((best, step) =>
    Math.abs(step - zoom) < Math.abs(best - zoom) ? step : best
  )
}

export function StatusBar({
  wordCount,
  charCount,
  zoom,
  onZoomChange,
  suggestHint,
  suggestionsEnabled,
  currentPage = 1,
  pageCount = 1
}: StatusBarProps) {
  const zoomOut = () => {
    const current = nearestStep(zoom)
    const idx = ZOOM_STEPS.indexOf(current as (typeof ZOOM_STEPS)[number])
    const next = ZOOM_STEPS[Math.max(0, (idx === -1 ? 4 : idx) - 1)]
    onZoomChange(next)
  }

  const zoomIn = () => {
    const current = nearestStep(zoom)
    const idx = ZOOM_STEPS.indexOf(current as (typeof ZOOM_STEPS)[number])
    const next = ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, (idx === -1 ? 4 : idx) + 1)]
    onZoomChange(next)
  }

  return (
    <div className="flex h-9 shrink-0 items-center justify-between gap-4 border-t border-stone-200/80 bg-[#faf8f5]/95 px-4 font-sans text-[11px] text-stone-500 backdrop-blur-sm dark:border-stone-800 dark:bg-[#181614]/95 dark:text-stone-400">
      <div className="min-w-0 truncate">
        {suggestionsEnabled ? (
          suggestHint ? (
            <span className="inline-flex items-center gap-1.5">
              <kbd className="rounded-md border border-stone-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
                Tab
              </kbd>
              <span>accept</span>
              <span className="text-stone-300 dark:text-stone-600">·</span>
              <kbd className="rounded-md border border-stone-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
                Esc
              </kbd>
              <span>dismiss</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/80" />
              Ready · suggestions on
            </span>
          )
        ) : (
          <span>Ready</span>
        )}
      </div>

      <div className="flex items-center gap-4">
        <span className="tabular-nums tracking-tight text-stone-600 dark:text-stone-300">
          Page {currentPage} of {pageCount}
        </span>
        <span className="tabular-nums tracking-tight text-stone-600 dark:text-stone-300">
          {wordCount.toLocaleString()} word{wordCount === 1 ? '' : 's'}
        </span>
        <span className="tabular-nums tracking-tight text-stone-400 dark:text-stone-500">
          {charCount.toLocaleString()} chars
        </span>

        <div className="flex items-center gap-1.5 border-l border-stone-200 pl-3 dark:border-stone-700">
          <button
            type="button"
            title="Zoom out (⌘-)"
            onClick={zoomOut}
            disabled={zoom <= 50}
            className="rounded-md p-1 text-stone-500 transition hover:bg-stone-900/5 hover:text-stone-800 disabled:opacity-40 dark:hover:bg-white/5 dark:hover:text-stone-200"
          >
            <Minus size={12} strokeWidth={2} />
          </button>
          <input
            type="range"
            min={50}
            max={200}
            step={1}
            value={zoom}
            onChange={(e) => onZoomChange(Number(e.target.value))}
            className="zoom-slider h-1 w-24 cursor-pointer appearance-none rounded-full bg-stone-200 dark:bg-stone-700"
            title="Zoom"
          />
          <button
            type="button"
            title="Zoom in (⌘+)"
            onClick={zoomIn}
            disabled={zoom >= 200}
            className="rounded-md p-1 text-stone-500 transition hover:bg-stone-900/5 hover:text-stone-800 disabled:opacity-40 dark:hover:bg-white/5 dark:hover:text-stone-200"
          >
            <Plus size={12} strokeWidth={2} />
          </button>
          <button
            type="button"
            title="Reset zoom to 100% (⌘0)"
            onClick={() => onZoomChange(100)}
            className="min-w-[2.75rem] rounded-md px-1.5 py-0.5 text-right font-medium tabular-nums tracking-tight text-stone-600 transition hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/5"
          >
            {Math.round(zoom)}%
          </button>
        </div>
      </div>
    </div>
  )
}

export { ZOOM_STEPS }
