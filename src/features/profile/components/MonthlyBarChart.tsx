import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import "../styles/monthly-bar-chart.scss";

/**
 * Monthly bar chart data point
 */
type MonthlyDataPoint = {
  month: string;
  count: number;
};

/**
 * Monthly bar chart props
 */
type MonthlyBarChartProps = {
  /** Chart data */
  data: MonthlyDataPoint[];
  /** Maximum count for scaling */
  maxCount: number;
  /** Chart width */
  width?: number;
  /** Chart height */
  height?: number;
};

/**
 * Monthly bar chart component using D3
 * Displays a bar chart with interactive tooltips
 */
export function MonthlyBarChart({
  data,
  maxCount,
  width = 800,
  height = 200,
}: MonthlyBarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width, height });

  /**
   * Updates dimensions based on container size
   */
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const updateDimensions = () => {
      const container = containerRef.current;
      if (container && container.clientWidth > 0 && container.clientHeight > 0) {
        // Use full container dimensions - padding is handled by the graph-container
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
    if (!svgRef.current) {
      return;
    }

    if (data.length === 0) {
      d3.select(svgRef.current).selectAll("*").remove();
      return;
    }

    // Clear previous content
    d3.select(svgRef.current).selectAll("*").remove();

    // Set up dimensions
    const margin = { top: 20, right: 20, bottom: 40, left: 60 };
    const innerWidth = dimensions.width - margin.left - margin.right;
    const innerHeight = dimensions.height - margin.top - margin.bottom;

    // Create SVG group
    const svg = d3
      .select(svgRef.current)
      .attr("width", dimensions.width)
      .attr("height", dimensions.height);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create scales
    const xScale = d3
      .scaleBand()
      .domain(data.map((d) => d.month))
      .range([0, innerWidth])
      .padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([0, maxCount])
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
      .attr("x", (d) => xScale(d.month) || 0)
      .attr("y", (d) => yScale(d.count))
      .attr("width", xScale.bandwidth())
      .attr("height", (d) => innerHeight - yScale(d.count))
      .attr("fill", "currentColor")
      .attr("opacity", 0.7)
      .attr("cursor", "pointer")
      .attr("rx", 2)
      .attr("ry", 2);

    // Add tooltip functionality
    const tooltip = d3.select(tooltipRef.current);

    const showTooltip = (event: MouseEvent, d: MonthlyDataPoint) => {
      // Use viewport coordinates for fixed positioning
      const x = event.clientX;
      const y = event.clientY;
      tooltip
        .style("opacity", 1)
        .style("left", `${x + 10}px`)
        .style("top", `${y - 10}px`)
        .html(`
          <div class="monthly-bar-chart__tooltip-content">
            <div class="monthly-bar-chart__tooltip-month">${d.month}</div>
            <div class="monthly-bar-chart__tooltip-count">${d.count} ${d.count === 1 ? "item" : "items"}</div>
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
      });

    // Add value labels on bars
    g.selectAll(".monthly-bar-chart__value-label")
      .data(data.filter((d) => d.count > 0))
      .enter()
      .append("text")
      .attr("class", "monthly-bar-chart__value-label")
      .attr("x", (d) => (xScale(d.month) || 0) + xScale.bandwidth() / 2)
      .attr("y", (d) => yScale(d.count) - 5)
      .attr("text-anchor", "middle")
      .attr("font-size", "12")
      .attr("font-weight", "bold")
      .attr("fill", "currentColor")
      .text((d) => d.count.toString());

    // Add x-axis labels
    g.selectAll(".monthly-bar-chart__x-label")
      .data(data)
      .enter()
      .append("text")
      .attr("class", "monthly-bar-chart__x-label")
      .attr("x", (d) => (xScale(d.month) || 0) + xScale.bandwidth() / 2)
      .attr("y", innerHeight + 20)
      .attr("text-anchor", "middle")
      .attr("font-size", "10")
      .attr("fill", "currentColor")
      .attr("opacity", 0.6)
      .text((d) => d.month.split(" ")[0]);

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
      .text((d) => Math.round(d).toString());

    // Cleanup function
    return () => {
      d3.select(svgRef.current).selectAll("*").remove();
    };
  }, [data, maxCount, dimensions]);

  return (
    <div ref={containerRef} className="monthly-bar-chart">
      <svg ref={svgRef} className="monthly-bar-chart__svg" />
      <div ref={tooltipRef} className="monthly-bar-chart__tooltip" />
    </div>
  );
}

