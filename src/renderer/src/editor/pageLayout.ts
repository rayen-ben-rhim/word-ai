/** A4 at 96dpi (210mm × 297mm) */
export const PAGE_WIDTH = 794
export const PAGE_HEIGHT = 1123
/** Visible gap between stacked pages (canvas shows through) */
export const PAGE_GAP = 32
/** Must match `.ProseMirror` padding in CSS */
export const PAGE_PADDING = 96

export function stackHeight(pageCount: number): number {
  const pages = Math.max(1, pageCount)
  return pages * PAGE_HEIGHT + Math.max(0, pages - 1) * PAGE_GAP
}
