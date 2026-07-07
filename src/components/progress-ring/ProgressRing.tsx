import "./progress-ring.scss";

/**
 * Props for the ProgressRing component.
 */
type ProgressRingProps = {
  /** Completion value between 0 and 100 */
  progress: number;
  /** Outer diameter of the ring in pixels */
  size?: number;
  /** Stroke width of the ring in pixels */
  stroke?: number;
  /** Accessible label suffix (e.g. "watched") */
  label?: string;
};

/**
 * ProgressRing component
 * Renders a circular SVG progress indicator with a centered percentage value.
 */
export function ProgressRing({
  progress,
  size = 68,
  stroke = 6,
  label = "complete",
}: ProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="progress-ring"
      style={{ width: `${size}px`, height: `${size}px` }}
      role="img"
      aria-label={`${clamped}% ${label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          className="progress-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          className="progress-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="progress-ring__value">{clamped}%</span>
    </div>
  );
}
