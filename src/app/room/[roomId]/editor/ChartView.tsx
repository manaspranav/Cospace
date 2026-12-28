import {
  arcPath,
  computeAxisScale,
  computePieSlices,
  formatChartNumber,
} from "@/frontend/lib/board-charts";
import type { ChartElement } from "@/shared/validation/board";

// Pure SVG chart renderer used directly on the whiteboard canvas, inside the
// live ChartEditor preview, and inside deleted-item thumbnails.
export default function ChartView({ element }: { element: ChartElement }) {
  const {
    x,
    y,
    w,
    h,
    chartType,
    title,
    data,
    background = "#FFFFFF",
    showLabels = true,
    showPercentages = true,
    showLegend = true,
    showValues = true,
    showGrid = true,
    innerRadius = 0.56,
    xAxisLabel,
    yAxisLabel,
  } = element;

  const width = Math.max(w, 80);
  const height = Math.max(h, 80);
  const pad = 16;
  const titleH = title?.trim() ? 30 : 0;
  const isRadial = chartType === "pie" || chartType === "doughnut";
  const legendItems = data.slice(0, 12);
  const legendRightW = isRadial && showLegend && width >= 260 ? Math.min(150, width * 0.36) : 0;
  const legendBottomH = isRadial && showLegend && legendRightW === 0 ? 34 : 0;

  const plotX = x + pad;
  const plotY = y + pad + titleH;
  const plotW = Math.max(width - pad * 2 - legendRightW, 40);
  const plotH = Math.max(height - pad * 2 - titleH - legendBottomH, 40);

  return (
    <g>
      {/* Card container */}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={14}
        fill={background}
        stroke="#E8E0EF"
        strokeWidth={1.5}
      />

      {/* Title */}
      {title?.trim() && (
        <text
          x={x + pad}
          y={y + pad + 14}
          fontSize={Math.max(12, Math.min(16, width * 0.036))}
          fontWeight={700}
          fill="#292333"
        >
          {title.trim().slice(0, 48)}
        </text>
      )}

      {/* Radial charts: Pie & Doughnut */}
      {isRadial && (() => {
        const { total, slices } = computePieSlices(data);
        const cx = plotX + plotW / 2;
        const cy = plotY + plotH / 2;
        const outerR = Math.max(Math.min(plotW, plotH) / 2 - 10, 18);
        const innerR = chartType === "doughnut" ? outerR * innerRadius : 0;

        return (
          <g>
            {total <= 0 ? (
              <g>
                <circle
                  cx={cx}
                  cy={cy}
                  r={outerR}
                  fill="none"
                  stroke="#E8E0EF"
                  strokeWidth={chartType === "doughnut" ? outerR - innerR : 2}
                  strokeDasharray="6 6"
                />
                <text
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  fontSize={12}
                  fill="#756B80"
                >
                  Total is 0
                </text>
              </g>
            ) : (
              slices.map((s, idx) => {
                const d = arcPath(cx, cy, outerR, innerR, s.startAngle, s.endAngle);
                const mid = (s.startAngle + s.endAngle) / 2;
                const labelR = chartType === "doughnut" ? (outerR + innerR) / 2 : outerR * 0.62;
                const lx = cx + Math.cos(mid) * labelR;
                const ly = cy + Math.sin(mid) * labelR;
                const showSlicePct = showPercentages && s.percent >= 7;

                return (
                  <g key={`${s.label}-${idx}`}>
                    <path d={d} fill={s.color} stroke="#FFFFFF" strokeWidth={1.5} />
                    {showSlicePct && (
                      <text
                        x={lx}
                        y={ly + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={700}
                        fill="#FFFFFF"
                        pointerEvents="none"
                      >
                        {Math.round(s.percent)}%
                      </text>
                    )}
                  </g>
                );
              })
            )}

            {/* Doughnut centre total */}
            {chartType === "doughnut" && total > 0 && (
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 2}
                  textAnchor="middle"
                  fontSize={Math.max(12, Math.min(20, innerR * 0.42))}
                  fontWeight={700}
                  fill="#292333"
                >
                  {formatChartNumber(total)}
                </text>
                <text
                  x={cx}
                  y={cy + 13}
                  textAnchor="middle"
                  fontSize={10}
                  fill="#756B80"
                >
                  Total
                </text>
              </g>
            )}

            {/* Right legend */}
            {showLegend && legendRightW > 0 && (
              <g transform={`translate(${plotX + plotW + 12}, ${plotY + 8})`}>
                {legendItems.map((item, i) => {
                  const pct = slices[i]?.percent ?? 0;
                  const ly = i * 20;
                  if (ly + 14 > plotH) return null;
                  const textParts = [
                    showLabels ? item.label.slice(0, 14) : "",
                    showPercentages && total > 0
                      ? `${Math.round(pct)}%`
                      : showValues
                        ? formatChartNumber(item.value)
                        : "",
                  ].filter(Boolean);
                  return (
                    <g key={`${item.label}-${i}`} transform={`translate(0, ${ly})`}>
                      <rect x={0} y={2} width={10} height={10} rx={3} fill={item.color} />
                      <text x={16} y={11} fontSize={11} fill="#292333">
                        {textParts.join(" · ")}
                      </text>
                    </g>
                  );
                })}
              </g>
            )}

            {/* Compact bottom legend for narrow radial charts */}
            {showLegend && legendBottomH > 0 && (
              <g transform={`translate(${plotX}, ${plotY + plotH + 14})`}>
                {legendItems.slice(0, 3).map((item, i) => (
                  <g key={`${item.label}-${i}`} transform={`translate(${i * (plotW / 3)}, 0)`}>
                    <rect x={0} y={2} width={8} height={8} rx={2} fill={item.color} />
                    <text x={12} y={10} fontSize={10} fill="#292333">
                      {item.label.slice(0, 8)}
                    </text>
                  </g>
                ))}
              </g>
            )}
          </g>
        );
      })()}

      {/* Vertical Bar Chart */}
      {chartType === "bar" && (() => {
        const axisLeft = 36;
        const axisBottom = xAxisLabel?.trim() ? 38 : 24;
        const chartX = plotX + axisLeft;
        const chartY = plotY + 6;
        const chartW = Math.max(plotW - axisLeft - 6, 20);
        const chartH = Math.max(plotH - axisBottom - 6, 20);
        const scale = computeAxisScale(data, 4);
        const span = scale.max - scale.min || 1;
        const yFor = (val: number) => chartY + chartH - ((val - scale.min) / span) * chartH;
        const zeroY = yFor(0);
        const step = chartW / Math.max(data.length, 1);
        const barW = Math.max(Math.min(step * 0.62, 54), 6);

        return (
          <g>
            {scale.ticks.map((tick) => {
              const ty = yFor(tick);
              return (
                <g key={tick}>
                  {showGrid && (
                    <line
                      x1={chartX}
                      x2={chartX + chartW}
                      y1={ty}
                      y2={ty}
                      stroke={tick === 0 ? "#BDA6D3" : "#EEE7F6"}
                      strokeWidth={tick === 0 ? 1.4 : 1}
                    />
                  )}
                  <text
                    x={chartX - 6}
                    y={ty + 3.5}
                    textAnchor="end"
                    fontSize={10}
                    fill="#756B80"
                  >
                    {formatChartNumber(tick)}
                  </text>
                </g>
              );
            })}

            {data.map((d, i) => {
              const val = Number.isFinite(d.value) ? d.value : 0;
              const bx = chartX + i * step + (step - barW) / 2;
              const yVal = yFor(val);
              const by = Math.min(yVal, zeroY);
              const bh = Math.max(Math.abs(zeroY - yVal), 1);

              return (
                <g key={`${d.label}-${i}`}>
                  <rect x={bx} y={by} width={barW} height={bh} rx={4} fill={d.color} />
                  {showValues && (
                    <text
                      x={bx + barW / 2}
                      y={val >= 0 ? by - 4 : by + bh + 12}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill="#292333"
                    >
                      {formatChartNumber(val)}
                    </text>
                  )}
                  {showLabels && (
                    <text
                      x={bx + barW / 2}
                      y={chartY + chartH + 15}
                      textAnchor="middle"
                      fontSize={10}
                      fill="#756B80"
                    >
                      {d.label.slice(0, 10)}
                    </text>
                  )}
                </g>
              );
            })}

            {xAxisLabel?.trim() && (
              <text
                x={chartX + chartW / 2}
                y={chartY + chartH + 31}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#756B80"
              >
                {xAxisLabel.trim()}
              </text>
            )}
            {yAxisLabel?.trim() && (
              <text
                x={plotX + 8}
                y={chartY + chartH / 2}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#756B80"
                transform={`rotate(-90 ${plotX + 8} ${chartY + chartH / 2})`}
              >
                {yAxisLabel.trim()}
              </text>
            )}
          </g>
        );
      })()}

      {/* Horizontal Bar Chart */}
      {chartType === "horizontalBar" && (() => {
        const labelW = showLabels ? Math.min(92, plotW * 0.3) : 8;
        const chartX = plotX + labelW;
        const chartY = plotY + 6;
        const chartW = Math.max(plotW - labelW - 34, 20);
        const chartH = Math.max(plotH - 26, 20);
        const scale = computeAxisScale(data, 4);
        const span = scale.max - scale.min || 1;
        const xFor = (val: number) => chartX + ((val - scale.min) / span) * chartW;
        const zeroX = xFor(0);
        const rowH = chartH / Math.max(data.length, 1);
        const barH = Math.max(Math.min(rowH * 0.6, 30), 6);

        return (
          <g>
            {scale.ticks.map((tick) => {
              const tx = xFor(tick);
              return (
                <g key={tick}>
                  {showGrid && (
                    <line
                      x1={tx}
                      x2={tx}
                      y1={chartY}
                      y2={chartY + chartH}
                      stroke={tick === 0 ? "#BDA6D3" : "#EEE7F6"}
                      strokeWidth={tick === 0 ? 1.4 : 1}
                    />
                  )}
                  <text
                    x={tx}
                    y={chartY + chartH + 14}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#756B80"
                  >
                    {formatChartNumber(tick)}
                  </text>
                </g>
              );
            })}

            {data.map((d, i) => {
              const val = Number.isFinite(d.value) ? d.value : 0;
              const by = chartY + i * rowH + (rowH - barH) / 2;
              const xVal = xFor(val);
              const bx = Math.min(xVal, zeroX);
              const bw = Math.max(Math.abs(zeroX - xVal), 1);

              return (
                <g key={`${d.label}-${i}`}>
                  {showLabels && (
                    <text
                      x={chartX - 8}
                      y={by + barH / 2 + 3.5}
                      textAnchor="end"
                      fontSize={10}
                      fill="#292333"
                    >
                      {d.label.slice(0, 12)}
                    </text>
                  )}
                  <rect x={bx} y={by} width={bw} height={barH} rx={4} fill={d.color} />
                  {showValues && (
                    <text
                      x={val >= 0 ? bx + bw + 5 : bx - 5}
                      y={by + barH / 2 + 3.5}
                      textAnchor={val >= 0 ? "start" : "end"}
                      fontSize={10}
                      fontWeight={600}
                      fill="#292333"
                    >
                      {formatChartNumber(val)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      })()}

      {/* Line & Area Charts */}
      {(chartType === "line" || chartType === "area") && (() => {
        const axisLeft = 36;
        const axisBottom = xAxisLabel?.trim() ? 38 : 24;
        const chartX = plotX + axisLeft;
        const chartY = plotY + 10;
        const chartW = Math.max(plotW - axisLeft - 12, 20);
        const chartH = Math.max(plotH - axisBottom - 10, 20);
        const scale = computeAxisScale(data, 4);
        const span = scale.max - scale.min || 1;
        const strokeColor = data[0]?.color || "#6D4B83";

        const pts = data.map((d, i) => {
          const val = Number.isFinite(d.value) ? d.value : 0;
          const px =
            data.length === 1
              ? chartX + chartW / 2
              : chartX + (i / (data.length - 1)) * chartW;
          const py = chartY + chartH - ((val - scale.min) / span) * chartH;
          return { ...d, value: val, px, py };
        });

        const linePath = pts
          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.px} ${p.py}`)
          .join(" ");
        const baseY = chartY + chartH - ((0 - scale.min) / span) * chartH;
        const areaPath =
          pts.length > 0
            ? `${linePath} L ${pts[pts.length - 1].px} ${baseY} L ${pts[0].px} ${baseY} Z`
            : "";

        return (
          <g>
            {scale.ticks.map((tick) => {
              const ty = chartY + chartH - ((tick - scale.min) / span) * chartH;
              return (
                <g key={tick}>
                  {showGrid && (
                    <line
                      x1={chartX}
                      x2={chartX + chartW}
                      y1={ty}
                      y2={ty}
                      stroke={tick === 0 ? "#BDA6D3" : "#EEE7F6"}
                      strokeWidth={tick === 0 ? 1.4 : 1}
                    />
                  )}
                  <text
                    x={chartX - 6}
                    y={ty + 3.5}
                    textAnchor="end"
                    fontSize={10}
                    fill="#756B80"
                  >
                    {formatChartNumber(tick)}
                  </text>
                </g>
              );
            })}

            {chartType === "area" && areaPath && (
              <path d={areaPath} fill={strokeColor} fillOpacity={0.18} />
            )}

            {pts.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {pts.map((p, i) => (
              <g key={`${p.label}-${i}`}>
                <circle
                  cx={p.px}
                  cy={p.py}
                  r={4}
                  fill="#FFFFFF"
                  stroke={p.color || strokeColor}
                  strokeWidth={2.2}
                />
                {showValues && (
                  <text
                    x={p.px}
                    y={p.py - 9}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill="#292333"
                  >
                    {formatChartNumber(p.value)}
                  </text>
                )}
                {showLabels && (
                  <text
                    x={p.px}
                    y={chartY + chartH + 15}
                    textAnchor="middle"
                    fontSize={10}
                    fill="#756B80"
                  >
                    {p.label.slice(0, 9)}
                  </text>
                )}
              </g>
            ))}

            {xAxisLabel?.trim() && (
              <text
                x={chartX + chartW / 2}
                y={chartY + chartH + 31}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#756B80"
              >
                {xAxisLabel.trim()}
              </text>
            )}
            {yAxisLabel?.trim() && (
              <text
                x={plotX + 8}
                y={chartY + chartH / 2}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#756B80"
                transform={`rotate(-90 ${plotX + 8} ${chartY + chartH / 2})`}
              >
                {yAxisLabel.trim()}
              </text>
            )}
          </g>
        );
      })()}
    </g>
  );
}
