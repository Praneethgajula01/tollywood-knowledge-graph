import { useMemo } from 'react';

const MIN_YEAR = 1910;
const MAX_YEAR = 2026;

const YearTimelineFilter = ({ sigmaInstance, isLoading, yearRange, setYearRange }) => {
  const { yearCounts, maxCount } = useMemo(() => {
    const counts = new Map();
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
      counts.set(y, 0);
    }

    if (sigmaInstance) {
      const graph = sigmaInstance.getGraph();
      graph.forEachNode((_, attrs) => {
        if (attrs.nodeType === 'movie') {
          const y = attrs.data?.year;
          if (y && y >= MIN_YEAR && y <= MAX_YEAR) {
            counts.set(y, (counts.get(y) || 0) + 1);
          }
        }
      });
    }

    let max = 1;
    counts.forEach((c) => {
      if (c > max) max = c;
    });

    return { yearCounts: counts, maxCount: max };
  }, [sigmaInstance, isLoading]);

  const [startYear, endYear] = yearRange;
  const isFiltered = startYear > MIN_YEAR || endYear < MAX_YEAR;

  const totalYears = MAX_YEAR - MIN_YEAR + 1;
  const chartWidth = 260;
  const chartHeight = 90;
  const padLeft = 24;
  const padRight = 6;
  const padTop = 8;
  const padBottom = 18;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const barW = plotW / totalYears;

  const startPct = ((startYear - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100;
  const endPct = ((endYear - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * 100;

  const xTicks = [1910, 1940, 1970, 2000, 2026];

  return (
    <div className="year-timeline-filter" style={{ marginTop: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: 0.85 }}>
          Movies by Year
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600 }}>
            {startYear} – {endYear}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={() => setYearRange([MIN_YEAR, MAX_YEAR])}
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#fff',
                borderRadius: '4px',
                padding: '1px 6px',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          background: 'rgba(0, 0, 0, 0.2)',
          borderRadius: '8px',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Y-axis label */}
        <text x={padLeft - 4} y={padTop + 6} textAnchor="end" fontSize="7" fill="rgba(255,255,255,0.55)">
          {maxCount}
        </text>
        <text x={padLeft - 4} y={padTop + plotH} textAnchor="end" fontSize="7" fill="rgba(255,255,255,0.55)">
          0
        </text>

        {/* Axes */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={padLeft}
          y2={padTop + plotH}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={padLeft + plotW}
          y2={padTop + plotH}
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />

        {/* Bars */}
        {Array.from(yearCounts.entries()).map(([year, count], idx) => {
          const h = count > 0 ? Math.max(2, Math.sqrt(count / maxCount) * plotH) : 0;
          const x = padLeft + idx * barW;
          const y = padTop + plotH - h;
          const inRange = year >= startYear && year <= endYear;
          return (
            <rect
              key={year}
              x={x}
              y={y}
              width={Math.max(1, barW - 0.3)}
              height={h}
              fill={inRange ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.18)'}
            >
              <title>{`${year}: ${count} movies`}</title>
            </rect>
          );
        })}

        {/* X-axis ticks */}
        {xTicks.map((tick) => {
          const x = padLeft + ((tick - MIN_YEAR) / (MAX_YEAR - MIN_YEAR)) * plotW;
          return (
            <text
              key={tick}
              x={x}
              y={chartHeight - 4}
              textAnchor={tick === MIN_YEAR ? 'start' : tick === MAX_YEAR ? 'end' : 'middle'}
              fontSize="7"
              fill="rgba(255,255,255,0.6)"
            >
              {tick}
            </text>
          );
        })}
      </svg>

      {/* Dual-thumb range slider */}
      <div className="dual-range-wrap">
        <div className="dual-range-track" />
        <div
          className="dual-range-fill"
          style={{ left: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
        />
        <input
          type="range"
          min={MIN_YEAR}
          max={MAX_YEAR}
          value={startYear}
          onChange={(e) => {
            const val = Math.min(Number(e.target.value), endYear);
            setYearRange([val, endYear]);
          }}
          className="dual-range-input"
          aria-label="Start year"
        />
        <input
          type="range"
          min={MIN_YEAR}
          max={MAX_YEAR}
          value={endYear}
          onChange={(e) => {
            const val = Math.max(Number(e.target.value), startYear);
            setYearRange([startYear, val]);
          }}
          className="dual-range-input"
          aria-label="End year"
        />
      </div>
    </div>
  );
};

export { MIN_YEAR, MAX_YEAR };
export default YearTimelineFilter;
