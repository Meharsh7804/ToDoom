import { useMemo } from 'react'
import { cn, parseDateKey, todayKey } from '../utils'
import type { HeatmapCell } from '../services/analyticsEngine'

const LEVEL_COLORS = [
  'var(--heat-0)',
  'var(--heat-1)',
  'var(--heat-2)',
  'var(--heat-3)',
  'var(--heat-4)',
]

export function ContributionHeatmap({
  cells,
  weeks = 16,
  title,
}: {
  cells: HeatmapCell[]
  weeks?: number
  title?: string
}) {
  const { grid, monthLabels } = useMemo(() => {
    // Take last (weeks*7) cells
    const slice = cells.slice(-weeks * 7)
    // Pad at front so first day aligns to week start (Mon)
    const padded: (HeatmapCell | null)[] = []
    if (slice.length > 0) {
      const firstDow = parseDateKey(slice[0].date).getDay() // 0 Sun
      const lead = firstDow === 0 ? 6 : firstDow - 1 // make Monday = 0
      for (let i = 0; i < lead; i++) padded.push(null)
    }
    for (const c of slice) padded.push(c)
    // pad end to full week
    while (padded.length % 7 !== 0) padded.push(null)

    // build columns (weeks)
    const cols: (HeatmapCell | null)[][] = []
    for (let i = 0; i < padded.length; i += 7) cols.push(padded.slice(i, i + 7))

    // month labels
    const labels: { col: number; label: string }[] = []
    let lastMonth = -1
    cols.forEach((col, colIndex) => {
      const firstReal = col.find((c) => c !== null)
      if (!firstReal) return
      const d = parseDateKey(firstReal.date)
      const m = d.getMonth()
      if (m !== lastMonth) {
        labels.push({ col: colIndex, label: d.toLocaleDateString(undefined, { month: 'short' }) })
        lastMonth = m
      }
    })

    return { grid: cols, monthLabels: labels }
  }, [cells, weeks])

  const dayLabels = ['Mon', '', 'Wed', '', 'Fri', '', '']

  return (
    <div>
      {title && <p className="mb-3 text-[13px] font-medium text-[var(--text)]">{title}</p>}
      <div className="overflow-x-auto">
        <div className="inline-block min-w-max">
          <div className="mb-1 ml-8 flex gap-[3px]" style={{ height: 14 }}>
            {grid.map((_, i) => {
              const m = monthLabels.find((x) => x.col === i)
              return (
                <div key={i} className="w-[12px] text-[10px] text-[var(--text-soft)] relative">
                  {m ? <span className="absolute left-0 whitespace-nowrap">{m.label}</span> : null}
                </div>
              )
            })}
          </div>
          <div className="flex gap-2">
            <div className="flex flex-col gap-[3px] pr-1">
              {dayLabels.map((d, i) => (
                <div key={i} className="h-[12px] text-[10px] leading-[12px] text-[var(--text-soft)] w-6">{d}</div>
              ))}
            </div>
            <div className="flex gap-[3px]">
              {grid.map((col, ci) => (
                <div key={ci} className="flex flex-col gap-[3px]">
                  {col.map((cell, ri) => (
                    <div
                      key={ri}
                      className="h-[12px] w-[12px] rounded-[3px] border border-black/[0.03]"
                      style={{ backgroundColor: cell ? LEVEL_COLORS[cell.level] : 'transparent' }}
                      title={cell ? `${cell.date}: ${cell.count}/${cell.total || 1} completed` : ''}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--text-soft)]">
        <span>Less</span>
        {LEVEL_COLORS.map((c, i) => (
          <span key={i} className="h-[11px] w-[11px] rounded-[3px]" style={{ backgroundColor: c }} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
