import { memo, useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { StatsMetric, TimeSeriesPoint } from "../hooks/useLibraryStats";
import { formatHours } from "../hooks/useLibraryStats";
import "../styles/daily-line-chart.scss";

/**
 * Daily line chart props
 */
type DailyLineChartProps = {
  /** Chart data (chronological daily points) */
  data: TimeSeriesPoint[];
  /** Maximum plotted value for scaling (count or hours, per `metric`) */
  maxValue: number;
  /** Which value to plot */
  metric: StatsMetric;
  /** Called when a day's point is clicked (e.g. to filter the library) */
  onPointClick?: (point: TimeSeriesPoint) => void;
};

/**
 * Formats a plotted value for axis labels and tooltips
 */
function formatMetricValue(value: number, metric: StatsMetric): string {
  return metric === "hours" ? formatHours(value) : Math.round(value).toString();
}

/**
 * Reads the plotted value off a point for the active metric
 */
function pointValue(point: TimeSeriesPoint, metric: StatsMetric): number {
  return metric === "hours" ? point.hours : point.count;
}

/**
 * Daily line chart component using D3
 * Displays a line chart with interactive tooltips and optional click-through
 */
export const DailyLineChart = memo(function DailyLineChart({
  data,
  maxValue,
  metric,
  onPointClick,
}: DailyLineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 200 });

  /**
   * Updates dimensions based on container size
   */
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const updateDimensions = () => {
      const container = containerRef.current;
      if (
        container &&
        container.clientWidth > 0 &&
        container.clientHeight > 0
      ) {
        // Use full container dimensions - padding is handled by the graph-container
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;
        const newWidth = Math.max(containerWidth, 400);
        const newHeight = Math.max(containerHeight, 150);

        // Only update if dimensions changed to avoid unnecessary re-renders
        setDimensions((prev) => {
          if (prev.width !== newWidth || prev.height !== newHeight) {
            return { width: newWidth, height: newHeight };
          }
          return prev;
        });
      }
    };

    // Use requestAnimationFrame to ensure container is rendered
    const rafId = requestAnimationFrame(() => {
      updateDimensions();
    });
    window.addEventListener("resize", updateDimensions);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateDimensions);
    };
  }, []);

  useEffect(() => {
    const svgNode = svgRef.current;
    if (!svgNode) {
      return;
    }

    if (data.length === 0) {
      d3.select(svgNode).selectAll("*").remove();
      return;
    }

    // Clear previous content
    d3.select(svgNode).selectAll("*").remove();

    // Set up dimensions
    const margin = { top: 20, right: 20, bottom: 40, left: 60 };
    const innerWidth = dimensions.width - margin.left - margin.right;
    const innerHeight = dimensions.height - margin.top - margin.bottom;

    // Create SVG group
    const svg = d3
      .select(svgNode)
      .attr("width", dimensions.width)
      .attr("height", dimensions.height);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3
      .scaleLinear()
      .domain([0, Math.max(data.length - 1, 1)])
      .range([0, innerWidth]);

    const yScale = d3
      .scaleLinear()
      .domain([0, Math.max(maxValue, 1)])
      .range([innerHeight, 0])
      .nice();

    // Create line generator
    const line = d3
      .line<TimeSeriesPoint>()
      .x((_, i) => xScale(i))
      .y((d) => yScale(pointValue(d, metric)))
      .curve(d3.curveMonotoneX)
      .defined((d) => !isNaN(pointValue(d, metric)));

    // Add grid lines
    const yTicks = yScale.ticks(5);
    g.selectAll(".grid-line")
      .data(yTicks)
      .enter()
      .append("line")
      .attr("class", "daily-line-chart__grid-line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => yScale(d))
      .attr("y2", (d) => yScale(d))
      .attr("stroke", "currentColor")
      .attr("stroke-width", 1)
      .attr("opacity", 0.1);

    // Add x-axis baseline
    g.append("line")
      .attr("class", "daily-line-chart__baseline")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", innerHeight)
      .attr("y2", innerHeight)
      .attr("stroke", "currentColor")
      .attr("stroke-width", 1)
      .attr("opacity", 0.5);

    // Add line path
    g.append("path")
      .datum(data)
      .attr("class", "daily-line-chart__line")
      .attr("fill", "none")
      .attr("stroke", "currentColor")
      .attr("stroke-width", 2)
      .attr("opacity", 0.8)
      .attr("d", line);

    // Add data points
    g.selectAll(".daily-line-chart__point")
      .data(data)
      .enter()
      .append("circle")
      .attr("class", "daily-line-chart__point")
      .attr("cx", (_, i) => xScale(i))
      .attr("cy", (d) => yScale(pointValue(d, metric)))
      .attr("r", 3)
      .attr("fill", "currentColor")
      .attr("opacity", 0.8)
      .attr("cursor", onPointClick ? "pointer" : "default");

    // Add invisible hover areas for better interaction
    const hoverAreas = g
      .selectAll(".daily-line-chart__hover-area")
      .data(data)
      .enter()
      .append("circle")
      .attr("class", "daily-line-chart__hover-area")
      .attr("cx", (_, i) => xScale(i))
      .attr("cy", (d) => yScale(pointValue(d, metric)))
      .attr("r", 8)
      .attr("fill", "transparent")
      .attr("cursor", onPointClick ? "pointer" : "default");

    // Add tooltip functionality
    const tooltip = d3.select(tooltipRef.current);

    const showTooltip = (event: MouseEvent, d: TimeSeriesPoint) => {
      // Use viewport coordinates for fixed positioning
      const x = event.clientX;
      const y = event.clientY;
      const value = pointValue(d, metric);
      tooltip
        .style("opacity", 1)
        .style("left", `${x + 10}px`)
        .style("top", `${y - 10}px`)
        .html(`
          <div class="daily-line-chart__tooltip-content">
            <div class="daily-line-chart__tooltip-date">${d.label}</div>
            <div class="daily-line-chart__tooltip-count">${formatMetricValue(
              value,
              metric
            )}${metric === "count" && value === 1 ? " item" : metric === "count" ? " items" : ""}</div>
          </div>
        `);
    };

    const hideTooltip = () => {
      tooltip.style("opacity", 0);
    };

    hoverAreas
      .on("mouseover", function (event, d) {
        showTooltip(event, d);
        const pointIndex = data.indexOf(d);
        g.selectAll(".daily-line-chart__point")
          .filter((_, i) => i === pointIndex)
          .attr("r", 5)
          .attr("opacity", 1);
      })
      .on("mousemove", function (event, d) {
        showTooltip(event, d);
      })
      .on("mouseout", function () {
        hideTooltip();
        g.selectAll(".daily-line-chart__point")
          .attr("r", 3)
          .attr("opacity", 0.8);
      })
      .on("click", function (_event, d) {
        if (onPointClick) {
          hideTooltip();
          onPointClick(d);
        }
      });

    // Add x-axis labels (adaptive spacing: every 7 days for short ranges,
    // every 30 days for long ones, plus first and last)
    const labelStride = data.length > 120 ? 30 : 7;
    const labelIndices: number[] = [];
    for (let i = 0; i < data.length; i++) {
      if (i === 0 || i === data.length - 1 || i % labelStride === 0) {
        labelIndices.push(i);
      }
    }

    g.selectAll(".daily-line-chart__x-label")
      .data(labelIndices)
      .enter()
      .append("text")
      .attr("class", "daily-line-chart__x-label")
      .attr("x", (i) => xScale(i))
      .attr("y", innerHeight + 20)
      .attr("text-anchor", "middle")
      .attr("font-size", "10")
      .attr("fill", "currentColor")
      .attr("opacity", 0.6)
      .text((i) => data[i].label);

    // Add y-axis labels
    g.selectAll(".daily-line-chart__y-label")
      .data(yTicks)
      .enter()
      .append("text")
      .attr("class", "daily-line-chart__y-label")
      .attr("x", -10)
      .attr("y", (d) => yScale(d) + 4)
      .attr("text-anchor", "end")
      .attr("font-size", "10")
      .attr("fill", "currentColor")
      .attr("opacity", 0.6)
      .text((d) => formatMetricValue(d, metric));

    // Cleanup function
    return () => {
      d3.select(svgNode).selectAll("*").remove();
    };
  }, [data, maxValue, metric, dimensions, onPointClick]);

  return (
    <div ref={containerRef} className="daily-line-chart">
      <svg ref={svgRef} className="daily-line-chart__svg" />
      <div ref={tooltipRef} className="daily-line-chart__tooltip" />
    </div>
  );
});
