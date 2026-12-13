// A train can have several connections in the window. Count each service-day
// trip once, with cancellation taking priority over delay and missing data.
export function createNetworkWindow(from, to) {
  const trips = new Map();
  return {
    visit(source, batch, row, reported) {
      const scheduled = batch.epoch + batch.dep[row] - (batch.depDelay?.[row] ?? 0);
      if (scheduled < from || scheduled >= to) return;
      const key = `${source}|${batch.trip[row]}|${batch.serviceDate[row]}`;
      const status = (batch.flags?.[row] ?? 0) & 1 ? 3
        : (batch.depDelay?.[row] ?? 0) > 0 || (batch.arrDelay?.[row] ?? 0) > 0 ? 2
          : reported ? 1 : 0;
      trips.set(key, Math.max(trips.get(key) ?? 0, status));
    },
    finish() {
      const result = { from, to, total: trips.size, clear: 0, delayed: 0, canceled: 0, unknown: 0 };
      for (const status of trips.values()) result[["unknown", "clear", "delayed", "canceled"][status]]++;
      return result;
    },
  };
}

export async function scanNetworkWindow(planner, sources, from, to) {
  for (const source of sources) {
    const start = Date.parse(source.manifest.coverageStart), end = Date.parse(source.manifest.coverageEnd);
    if ((Number.isFinite(start) && from * 1000 < start) || (Number.isFinite(end) && to * 1000 > end)) {
      throw new Error("outsideCoverage");
    }
  }
  const summary = createNetworkWindow(from, to);
  for (const source of sources) {
    // scanConnections filters by overlaid departure time. Widen the scan by
    // the overlay's delay margin, then filter by scheduled time in visit().
    await planner.scanConnections(source, from, to + (source.realtimeMargin ?? 0), (batch, row) => {
      const reported = planner.realtimeStop(source, batch.trip[row], batch.serviceDate[row], batch.dS[row], "dep", batch.stopSequence?.[row]) !== null;
      summary.visit(source.id, batch, row, reported);
    });
  }
  return summary.finish();
}
