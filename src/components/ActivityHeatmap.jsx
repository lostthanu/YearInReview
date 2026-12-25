import React, { useMemo } from 'react';
import { Flame } from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function cellColor(count) {
  if (!count) return 'rgba(255, 255, 255, 0.045)';
  if (count === 1) return '#5b21b6'; // deep violet
  if (count === 2) return '#8b5cf6'; // vivid violet
  if (count === 3) return '#c084fc'; // bright lavender
  if (count === 4) return '#fb923c'; // warm orange
  return '#f97316'; // fiery cinema orange
}

export default function ActivityHeatmap({ year, heatmap, longestStreak, streakRange, activeDays }) {
  const { weeks, monthMarkers } = useMemo(() => {
    const map = new Map(heatmap.map((h) => [h.date, h]));
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));

    // Align grid start to Monday (Mon=0 ... Sun=6)
    const startDay = (start.getUTCDay() + 6) % 7;
    const cursor = new Date(start);
    cursor.setUTCDate(cursor.getUTCDate() - startDay);

    const grid = [];
    const markers = [];
    let lastMonth = -1;

    while (cursor <= end || grid.length === 0 || (cursor.getUTCDay() + 6) % 7 !== 0) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const iso = cursor.toISOString().slice(0, 10);
        const inYear = cursor.getUTCFullYear() === year;
        const m = cursor.getUTCMonth();
        if (inYear && m !== lastMonth && d === 0) {
          markers.push({ weekIdx: grid.length, label: MONTHS[m] });
          lastMonth = m;
        } else if (inYear && m !== lastMonth && cursor.getUTCDate() === 1 && markers.every((x) => x.label !== MONTHS[m])) {
          markers.push({ weekIdx: grid.length, label: MONTHS[m] });
          lastMonth = m;
        }
        const entry = inYear ? map.get(iso) : null;
        week.push({
          date: iso,
          inYear,
          count: entry?.count || 0,
          titles: entry?.titles || [],
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      grid.push(week);
      if (grid.length > 54) break;
    }

    return { weeks: grid, monthMarkers: markers };
  }, [year, heatmap]);

  return (
    <div className="glass-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
            <Flame className="w-5 h-5 text-cinemaOrange-400" />
            {year} Activity Heatmap
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Every day you rated or watched a movie or episode across the year
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-200">
            <span className="font-bold text-cinemaViolet-300 tabular-nums">{activeDays}</span> active days
          </div>
          <div
            className="px-2.5 py-1 rounded-full bg-cinemaOrange-500/15 border border-cinemaOrange-500/35 text-orange-200"
            title={streakRange || ''}
          >
            Best streak: <span className="font-bold tabular-nums">{longestStreak}d</span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[680px]">
          {/* Month labels */}
          <div className="grid grid-flow-col auto-cols-[12px] gap-[3px] pl-7 mb-1.5 relative h-4">
            {weeks.map((_, wi) => {
              const marker = monthMarkers.find((m) => m.weekIdx === wi);
              return (
                <div key={wi} className="text-[10px] text-zinc-400 overflow-visible whitespace-nowrap">
                  {marker ? marker.label : ''}
                </div>
              );
            })}
          </div>

          {/* Grid */}
          <div className="flex gap-[3px]">
            <div className="flex flex-col gap-[3px] w-6 text-[10px] text-zinc-500 pr-1">
              <span className="h-[12px] leading-[12px]">M</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">W</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">F</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]" />
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {week.map((day) => (
                  <div
                    key={day.date}
                    title={
                      !day.inYear
                        ? ''
                        : day.count
                        ? `${day.date} — ${day.count} title${day.count > 1 ? 's' : ''}\n${day.titles.join(', ')}`
                        : `${day.date} — no activity`
                    }
                    className={`w-[12px] h-[12px] rounded-[3px] transition-transform ${
                      day.inYear ? 'hover:scale-125 hover:ring-1 hover:ring-white/60 cursor-default' : 'opacity-0'
                    }`}
                    style={{ backgroundColor: day.inYear ? cellColor(day.count) : 'transparent' }}
                  />
                ))}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-end gap-1.5 mt-3 text-[11px] text-zinc-400">
            <span>Less</span>
            {[0, 1, 2, 3, 4, 5].map((lvl) => (
              <span
                key={lvl}
                className="w-[11px] h-[11px] rounded-[2px] border border-white/10"
                style={{ backgroundColor: cellColor(lvl) }}
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>
    </div>
  );
}
