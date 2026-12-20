/**
 * Minimal, dependency-free parser for the Prometheus text exposition format.
 *
 * The RelayForge backend serves /metrics as `text/plain; version=0.0.4`
 * (prom-client), NOT JSON, so this module is the single place that understands
 * that wire format. It ignores comments/HELP/TYPE lines and rejects nothing —
 * malformed lines are skipped rather than thrown, so a partial response still
 * renders something useful.
 */

export interface MetricSample {
  name: string;
  labels: Record<string, string>;
  value: number;
}

const SAMPLE_RE = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(\{[^}]*\})?\s+([^\s]+)(?:\s+\d+)?$/;
const LABEL_RE = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:[^"\\]|\\.)*)"/g;

function parseLabels(raw: string | undefined): Record<string, string> {
  const labels: Record<string, string> = {};
  if (!raw) return labels;
  const inner = raw.slice(1, -1);
  LABEL_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = LABEL_RE.exec(inner)) !== null) {
    const key = match[1];
    const value = match[2];
    if (key && value !== undefined) {
      labels[key] = value.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
    }
  }
  return labels;
}

export function parsePrometheusText(text: string): MetricSample[] {
  const samples: MetricSample[] = [];

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = SAMPLE_RE.exec(line);
    if (!match) continue;

    const name = match[1];
    const value = Number(match[3]);
    if (!name || !Number.isFinite(value)) continue;

    samples.push({ name, labels: parseLabels(match[2]), value });
  }

  return samples;
}

export function samplesByName(samples: MetricSample[], name: string): MetricSample[] {
  return samples.filter((sample) => sample.name === name);
}

/** Sum of a counter, optionally filtered by a label value. */
export function sumCounter(
  samples: MetricSample[],
  name: string,
  labelFilter?: { key: string; value: string },
): number {
  return samplesByName(samples, name).reduce((total, sample) => {
    if (labelFilter && sample.labels[labelFilter.key] !== labelFilter.value) return total;
    return total + sample.value;
  }, 0);
}

/** Sum of `name_sum` / `name_count` → mean in the metric's base unit. */
export function histogramAverage(
  samples: MetricSample[],
  baseName: string,
  labelFilter?: { key: string; value: string },
): number | null {
  const pick = (suffix: string) =>
    samplesByName(samples, `${baseName}${suffix}`).reduce((total, sample) => {
      if (labelFilter && sample.labels[labelFilter.key] !== labelFilter.value) return total;
      return total + sample.value;
    }, 0);

  const sum = pick("_sum");
  const count = pick("_count");
  if (!count) return null;
  return sum / count;
}

interface Bucket {
  le: number;
  count: number;
}

/** Collapse a labelled histogram into cumulative buckets keyed by `le`. */
export function histogramBuckets(
  samples: MetricSample[],
  baseName: string,
  labelFilter?: { key: string; value: string },
): Bucket[] {
  const byLe = new Map<number, number>();

  for (const sample of samplesByName(samples, `${baseName}_bucket`)) {
    if (labelFilter && sample.labels[labelFilter.key] !== labelFilter.value) continue;
    const le = Number(sample.labels.le);
    if (!Number.isFinite(le)) continue;
    byLe.set(le, (byLe.get(le) ?? 0) + sample.value);
  }

  return [...byLe.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([le, count]) => ({ le, count }));
}

/**
 * Percentile from cumulative buckets with linear interpolation inside the
 * matched bucket. Approximate by nature — bucket width is the resolution limit.
 */
export function percentileFromBuckets(buckets: Bucket[], percentile: number): number | null {
  if (buckets.length === 0) return null;

  const total = buckets[buckets.length - 1]?.count ?? 0;
  if (total <= 0) return null;

  const target = total * percentile;

  let previousCount = 0;
  let previousLe = 0;

  for (const bucket of buckets) {
    if (bucket.count >= target) {
      const inBucket = bucket.count - previousCount;
      if (inBucket <= 0) return bucket.le;
      const ratio = (target - previousCount) / inBucket;
      return previousLe + ratio * (bucket.le - previousLe);
    }
    previousCount = bucket.count;
    previousLe = bucket.le;
  }

  return buckets[buckets.length - 1]?.le ?? null;
}
