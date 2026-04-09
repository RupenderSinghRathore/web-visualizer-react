import { useEffect, useRef } from "react";
import * as d3 from "d3";

function buildGraph(raw) {
  const graph = raw.graph ?? raw;
  const nodeMap = {};
  const edgeSet = new Set();
  const edges = [];

  Object.entries(graph).forEach(([path, edge]) => {
    if (!nodeMap[path]) nodeMap[path] = { id: path, visited: 0, status: null, crawled: false };
    nodeMap[path].visited = edge.visited;
    nodeMap[path].status = edge.status;
    nodeMap[path].crawled = true;

    [...new Set(edge.links)].filter(l => l !== path).forEach(link => {
      const key = [path, link].sort().join("||");
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push({ source: path, target: link });
      }
      if (!nodeMap[link]) nodeMap[link] = { id: link, visited: 0, status: null, crawled: false };
    });
  });

  return { nodes: Object.values(nodeMap), edges };
}

function nodeColor(d) {
  if (!d.crawled) return "#EF9F27";
  if (d.status >= 400) return "#E24B4A";
  return "#378ADD";
}

function nodeRadius(d) {
  return Math.max(5, Math.min(22, 5 + Math.sqrt(d.visited || 1) * 2.5));
}

function shortLabel(id) {
  const parts = id.split("/").filter(Boolean);
  const last = parts[parts.length - 1] || "/";
  return last.length > 22 ? last.slice(0, 20) + "…" : last;
}

export default function GraphView({ data }) {
  const svgRef = useRef(null);
  const simRef = useRef(null);

  useEffect(() => {
    if (!data || !svgRef.current) return;

    const { nodes, edges } = buildGraph(data);
    const wrap = svgRef.current.parentElement;
    const W = wrap.clientWidth || 900;
    const H = 560;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", W).attr("height", H);

    // arrow marker
    svg.append("defs").append("marker")
      .attr("id", "arrow")
      .attr("viewBox", "0 -4 8 8")
      .attr("refX", 14)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path").attr("d", "M0,-4L8,0L0,4").attr("fill", "#888");

    const zoomG = svg.append("g");
    svg.call(
      d3.zoom().scaleExtent([0.1, 4]).on("zoom", (e) => {
        zoomG.attr("transform", e.transform);
      })
    );

    const linkSel = zoomG.append("g")
      .selectAll("line")
      .data(edges)
      .join("line")
      .attr("stroke", "#aaa")
      .attr("stroke-width", 1)
      .attr("stroke-opacity", 0.5)
      .attr("marker-end", "url(#arrow)");

    const nodeSel = zoomG.append("g")
      .selectAll("g")
      .data(nodes)
      .join("g")
      .attr("cursor", "pointer")
      .call(
        d3.drag()
          .on("start", (e, d) => {
            if (!e.active) simRef.current.alphaTarget(0.3).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
          .on("end", (e, d) => {
            if (!e.active) simRef.current.alphaTarget(0);
            d.fx = null; d.fy = null;
          })
      );

    nodeSel.append("circle")
      .attr("r", (d) => nodeRadius(d))
      .attr("fill", (d) => nodeColor(d))
      .attr("stroke", "#fff")
      .attr("stroke-width", 1.5);

    nodeSel.append("text")
      .text((d) => shortLabel(d.id))
      .attr("y", (d) => nodeRadius(d) + 11)
      .attr("text-anchor", "middle")
      .attr("font-size", "10px")
      .attr("fill", "#888")
      .attr("pointer-events", "none");

    // tooltip
    const tooltip = d3.select(wrap)
      .selectAll(".gv-tooltip")
      .data([null])
      .join("div")
      .attr("class", "gv-tooltip")
      .style("position", "absolute")
      .style("pointer-events", "none")
      .style("background", "var(--bg)")
      .style("border", "1px solid var(--border)")
      .style("border-radius", "8px")
      .style("padding", "8px 12px")
      .style("font-size", "12px")
      .style("max-width", "260px")
      .style("word-break", "break-all")
      .style("display", "none")
      .style("z-index", "10");

    nodeSel
      .on("mousemove", (e, d) => {
        const rect = wrap.getBoundingClientRect();
        tooltip
          .style("display", "block")
          .style("left", e.clientX - rect.left + 12 + "px")
          .style("top", e.clientY - rect.top - 10 + "px")
          .html(
            `<strong>${d.id}</strong><br/>Visited: ${d.visited}<br/>Status: ${d.status ?? "not crawled"}`
          );
      })
      .on("mouseleave", () => tooltip.style("display", "none"));

    simRef.current = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(edges).id((d) => d.id).distance(90))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(W / 2, H / 2))
      .force("collision", d3.forceCollide().radius((d) => nodeRadius(d) + 4))
      .on("tick", () => {
        linkSel
          .attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y)
          .attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
        nodeSel.attr("transform", (d) => `translate(${d.x},${d.y})`);
      });

    return () => {
      if (simRef.current) simRef.current.stop();
    };
  }, [data]);

  return (
    <div style={{ position: "relative", width: "100%", borderRadius: "14px", overflow: "hidden", border: "1px solid var(--border)" }}>
      <svg ref={svgRef} style={{ display: "block", background: "var(--code-bg)" }} />
      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", padding: "8px 12px", fontSize: "12px", color: "var(--text)", borderTop: "1px solid var(--border)" }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#378ADD", marginRight: 5 }}/>OK (2xx)</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#E24B4A", marginRight: 5 }}/>Error (4xx/5xx)</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#EF9F27", marginRight: 5 }}/>Not crawled</span>
        <span style={{ marginLeft: "auto", opacity: 0.6 }}>Scroll to zoom · Drag nodes</span>
      </div>
    </div>
  );
}
