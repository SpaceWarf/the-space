import { useMemo } from "react";
import type { TimeSeriesPoint } from "../hooks/useLibraryStats";
import "../styles/heatmap-calendar.scss";

/**
 * HeatmapCalendar props
 */
type HeatmapCalendarProps = {
  /** Daily activity cells, oldest first (one per day) */
  cells: TimeSeriesPoint[];
};

/**
 * Monday-first index of a date (0 = Monday … 6 = Sunday)
 */
function mondayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/**
 * Builds Monday-first week columns from a chronological list of daily cells,
 * padding the first and last weeks so every column has exactly 7 rows.
 */
function buildWeeks(
  cells: TimeSeriesPoint[]
): Array<Array<TimeSeriesPoint | null>> {
  if (cells.length === 0) {
    return [];
  }
  const weeks: Array<Array<TimeSeriesPoint | null>> = [];
  let currentWeek: Array<TimeSeriesPoint | null> = new Array(7).fill(null);
  let previousSlot = -1;

  cells.forEach((cell) => {
    const slot = mondayIndex(new Date(`${cell.key}T00:00:00`));
    // Cells are chronological, so the weekday slot only decreases when a new
    // Monday-first week begins.
    if (previousSlot !== -1 && slot < previousSlot) {
      weeks.push(currentWeek);
      currentWeek = new Array(7).fill(null);
    }
    currentWeek[slot] = cell;
    previousSlot = slot;
  });
  weeks.push(currentWeek);
  return weeks;
}

/**
 * HeatmapCalendar component
 * GitHub-style activity heatmap: one column per week (Monday-first), cell
 * intensity scaled to the busiest day in the window.
 */
export function HeatmapCalendar({ cells }: HeatmapCalendarProps) {
  const weeks = useMemo(() => buildWeeks(cells), [cells]);
  const maxCount = useMemo(
    () => cells.reduce((max, cell) => Math.max(max, cell.count), 0),
    [cells]
  );
  const todayKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  if (cells.length === 0) {
    return null;
  }

  /**
   * Intensity level 1–3 relative to the busiest day (0 = no activity)
   */
  const levelOf = (count: number): number => {
    if (count <= 0 || maxCount <= 0) {
      return 0;
    }
    if (count <= maxCount / 3) {
      return 1;
    }
    if (count <= (maxCount * 2) / 3) {
      return 2;
    }
    return 3;
  };

  let previousMonth = "";

  return (
    <div
      className="heatmap-calendar"
      role="img"
      aria-label={`Daily watching activity for the last ${cells.length} days`}
    >
      <div className="heatmap-calendar__days" aria-hidden="true">
        <div className="heatmap-calendar__month-slot" />
        {["Mon", "", "Wed", "", "Fri", "", ""].map((label, index) => (
          <div className="heatmap-calendar__day-label" key={index}>
            {label}
          </div>
        ))}
      </div>
      <div className="heatmap-calendar__scroll">
        <div className="heatmap-calendar__grid">
          {weeks.map((week, weekIndex) => {
            const firstCell = week.find((cell) => cell !== null);
            const monthLabel = (() => {
              if (!firstCell) {
                return "";
              }
              const month = new Date(
                `${firstCell.key}T00:00:00`
              ).toLocaleDateString("en-US", { month: "short" });
              if (month !== previousMonth) {
                previousMonth = month;
                return month;
              }
              return "";
            })();

            return (
              <div
                className="heatmap-calendar__column"
                key={`${weekIndex}-${firstCell?.key ?? "empty"}`}
              >
                <div className="heatmap-calendar__month">{monthLabel}</div>
                {week.map((cell, dayIndex) =>
                  cell === null ? (
                    <div
                      className="heatmap-calendar__cell heatmap-calendar__cell--blank"
                      key={`blank-${dayIndex}`}
                      aria-hidden="true"
                    />
                  ) : (
                    <div
                      className={`heatmap-calendar__cell heatmap-calendar__cell--l${levelOf(
                        cell.count
                      )}${cell.key === todayKey ? " heatmap-calendar__cell--today" : ""}`}
                      key={cell.key}
                      title={`${cell.label} — ${cell.count} ${
                        cell.count === 1 ? "item" : "items"
                      }`}
                      aria-label={`${cell.label}: ${cell.count} ${
                        cell.count === 1 ? "item" : "items"
                      }`}
                    />
                  )
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
