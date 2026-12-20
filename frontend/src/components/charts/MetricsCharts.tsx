import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RouteStat, StatusStat } from "@/api/metrics";

const axisStyle = { fontSize: 10.5, fill: "#6f7686" } as const;

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number | string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 shadow-xl">
      <p className="max-w-[240px] truncate font-mono text-[11px] text-ink-2">{label}</p>
      <p className="mt-0.5 text-[11.5px] text-ink">
        <span className="font-mono tabular-nums">{payload[0]?.value ?? 0}</span> requests
      </p>
    </div>
  );
}

/**
 * Requests per Express route template, busiest first.
 *
 * Rendered as a labelled meter list rather than a chart: route templates are long
 * and an axis label would clip them. A meter keeps the label readable, truncates
 * with an ellipsis and still shows the relative share.
 */
export function RouteTrafficChart({ routes }: { routes: RouteStat[] }) {
  const max = routes.reduce((peak, route) => Math.max(peak, route.requests), 0) || 1;

  return (
    <ul className="space-y-3">
      {routes.slice(0, 8).map((route) => {
        const share = Math.round((route.requests / max) * 100);
        return (
          <li key={`${route.method}-${route.route}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span
                className="truncate font-mono text-[11px] text-ink-2"
                title={`${route.method} ${route.route}`}
              >
                <span className="text-brand-ink">{route.method}</span> {route.route}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-3">
                {route.requests}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5b6cf6] to-[#8b7cff]"
                style={{ width: `${Math.max(2, share)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const STATUS_COLORS: Record<string, string> = {
  "2xx": "#3ddc97",
  "3xx": "#56a6ff",
  "4xx": "#f5b544",
  "5xx": "#f4667a",
};

/** Response class mix for the API process. */
export function StatusMixChart({
  statuses,
  height = 160,
}: {
  statuses: StatusStat[];
  height?: number;
}) {
  const data = statuses.map((status) => ({ label: status.statusClass, requests: status.requests }));

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="#1f2430" strokeDasharray="3 4" />
          <XAxis dataKey="label" stroke="transparent" tick={axisStyle} tickLine={false} />
          <YAxis stroke="transparent" tick={axisStyle} allowDecimals={false} tickLine={false} />
          <Tooltip cursor={{ fill: "rgba(255,255,255,0.03)" }} content={<ChartTooltip />} />
          <Bar dataKey="requests" radius={[3, 3, 0, 0]} barSize={34}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={STATUS_COLORS[entry.label] ?? "#7c6bf5"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
