import { createPlanner } from "@irail/planner/core";
import { tableFromIPC, RecordBatchReader } from "apache-arrow";
import { scanNetworkWindow } from "./network-window.js";

const planner = createPlanner({ tableFromIPC, RecordBatchReader });
let sources, queue = Promise.resolve();

async function network({ dataUrl, from, to }) {
  if (!sources) {
    const descriptors = await planner.discoverSources(dataUrl);
    sources = await Promise.all(descriptors.map(planner.loadSource));
  }
  let feedError = false;
  try { await planner.refreshRealtime(sources); }
  catch { feedError = true; }
  const feed = planner.getRealtimeStatus(sources);
  let result;
  try { result = await scanNetworkWindow(planner, sources, from, to); }
  catch (error) {
    if (error.message === "outsideCoverage") sources = null;
    throw error;
  }
  return { ...result, feed, feedError, calculatedAt: Date.now() };
}

self.addEventListener("message", ({ data: { id, payload } }) => {
  queue = queue.then(async () => {
    try { self.postMessage({ id, type: "result", result: await network(payload) }); }
    catch (error) { self.postMessage({ id, type: "error", error: error.message }); }
  });
});
