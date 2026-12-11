import { memo, useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { StatsMetric, TimeSeriesPoint } from "../hooks/useLibraryStats";
import { formatHours } from "../hooks/useLibraryStats";
import "../styles/monthly-bar-chart.scss";

/**
 * Monthly bar chart props
 */
type MonthlyBarChartProps = {
  /** Chart data (chronological monthly points) */
  data: TimeSeriesPoint[];
  /** Maximum plotted value for scaling (count or hours, per `metric`) */
  maxValue: number;
  /** Which value to plot */
  metric: StatsMetric;
  /** Called when a month's bar is clicked (e.g. to filter the library) */
  onBarClick?: (point: TimeSeriesPoint) => void;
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
 * Monthly bar chart component using D3
 * Displays a bar chart with interactive tooltips and optional click-through
 */
export const MonthlyBarChart = memo(function MonthlyBarChart({
  data,
  maxValue,
  metric,
  onBarClick,
}: MonthlyBarChartProps) {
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
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;
        setDimensions({
          width: Math.max(containerWidth, 400),
          height: Math.max(containerHeight, 150),
        });
      }
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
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
      .scaleBand()
      .domain(data.map((d) => d.key))
      .range([0, innerWidth])
      .padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, Math.max(maxValue, 1)])
      .range([innerHeight, 0])
      .nice();

    // Add grid lines
    const yTicks = yScale.ticks(5);
    g.selectAll(".grid-line")
      .data(yTicks)
      .enter()
      .append("line")
      .attr("class", "monthly-bar-chart__grid-line")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", (d) => yScale(d))
      .attr("y2", (d) => yScale(d))
      .attr("stroke", "currentColor")
      .attr("stroke-width", 1)
      .attr("opacity", 0.1);

    // Add x-axis baseline
    g.append("line")
      .attr("class", "monthly-bar-chart__baseline")
      .attr("x1", 0)
      .attr("x2", innerWidth)
      .attr("y1", innerHeight)
      .attr("y2", innerHeight)
      .attr("stroke", "currentColor")
      .attr("stroke-width", 1)
      .attr("opacity", 0.3);

    // Add bars
    const bars = g
      .selectAll(".monthly-bar-chart__bar")
      .data(data)
      .enter()
      .append("rect")
      .attr("class", "monthly-bar-chart__bar")
      .attr("x", (d) => xScale(d.key) || 0)
      .attr("y", (d) => yScale(pointValue(d, metric)))
      .attr("width", xScale.bandwidth())
      .attr("height", (d) => innerHeight - yScale(pointValue(d, metric)))
      .attr("fill", "currentColor")
      .attr("opacity", 0.7)
      .attr("cursor", onBarClick ? "pointer" : "default")
      .attr("rx", 2)
      .attr("ry", 2);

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
          <div class="monthly-bar-chart__tooltip-content">
            <div class="monthly-bar-chart__tooltip-month">${d.label}</div>
            <div class="monthly-bar-chart__tooltip-count">${formatMetricValue(
              value,
              metric
            )}${metric === "count" && value === 1 ? " item" : metric === "count" ? " items" : ""}</div>
          </div>
        `);
    };

    const hideTooltip = () => {
      tooltip.style("opacity", 0);
    };

    bars
      .on("mouseover", function (event, d) {
        showTooltip(event, d);
        d3.select(this).attr("opacity", 1);
      })
      .on("mousemove", function (event, d) {
        showTooltip(event, d);
      })
      .on("mouseout", function () {
        hideTooltip();
        d3.select(this).attr("opacity", 0.7);
      })
      .on("click", function (_event, d) {
        if (onBarClick) {
          hideTooltip();
          onBarClick(d);
        }
      });

    // Add value labels on bars
    g.selectAll(".monthly-bar-chart__value-label")
      .data(data.filter((d) => pointValue(d, metric) > 0))
      .enter()
      .append("text")
      .attr("class", "monthly-bar-chart__value-label")
      .attr("x", (d) => (xScale(d.key) || 0) + xScale.bandwidth() / 2)
      .attr("y", (d) => yScale(pointValue(d, metric)) - 5)
      .attr("text-anchor", "middle")
      .attr("font-size", "12")
      .attr("font-weight", "bold")
      .attr("fill", "currentColor")
      .text((d) => formatMetricValue(pointValue(d, metric), metric));

    // Add x-axis labels
    g.selectAll(".monthly-bar-chart__x-label")
      .data(data)
      .enter()
      .append("text")
      .attr("class", "monthly-bar-chart__x-label")
      .attr("x", (d) => (xScale(d.key) || 0) + xScale.bandwidth() / 2)
      .attr("y", innerHeight + 20)
      .attr("text-anchor", "middle")
      .attr("font-size", "10")
      .attr("fill", "currentColor")
      .attr("opacity", 0.6)
      .text((d) => d.label.split(" ")[0]);

    // Add y-axis labels
    g.selectAll(".monthly-bar-chart__y-label")
      .data(yTicks)
      .enter()
      .append("text")
      .attr("class", "monthly-bar-chart__y-label")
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
  }, [data, maxValue, metric, dimensions, onBarClick]);

  return (
    <div ref={containerRef} className="monthly-bar-chart">
      <svg ref={svgRef} className="monthly-bar-chart__svg" />
      <div ref={tooltipRef} className="monthly-bar-chart__tooltip" />
    </div>
  );
});
