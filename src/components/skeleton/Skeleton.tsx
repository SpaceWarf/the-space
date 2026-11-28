import "./skeleton.scss";

export function Skeleton({
  width = "100%",
  height = "200px",
  shape = "rect",
  className = "",
}: {
  width?: string;
  height?: string;
  shape?: "rect" | "circle" | "text";
  className?: string;
}) {
  return (
    <div
      className={`skeleton skeleton--${shape} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
