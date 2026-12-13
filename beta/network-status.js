import { dateAndTime } from "./time.js";
import { isoToDateInput } from "./date-time.js";

const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderNetworkStatus({ feed, kind, t, language, checkedAt, snapshot, pending, error }) {
  const number = value => new Intl.NumberFormat(language).format(value);
  const percent = value => new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(value);
  const date = value => value ? `${isoToDateInput(dateAndTime(value).date)} · ${new Intl.DateTimeFormat("nl-BE", {
    timeZone: "Europe/Brussels",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(new Date(value))}` : "—";
  const count = value => Number.isInteger(value) && value >= 0 ? number(value) : "—";
  const text = key => escape(t(key));
  let chart = `<p class="network-empty">${text(error || (pending || kind === "loading" ? "networkLoading" : "noSnapshot"))}</p>`;
  if (snapshot) {
    const categories = [["clear", "noDelay"], ["delayed", "networkDelayed"], ["canceled", "networkCanceled"], ["unknown", "networkUnknown"]];
    const share = key => snapshot.total ? snapshot[key] / snapshot.total : 0;
    chart = `<p class="network-window">${escape(date(snapshot.from * 1000))} → ${escape(date(snapshot.to * 1000))}</p>
    <div class="network-breakdown">
      <div class="network-donut${snapshot.total ? "" : " is-empty"}" style="--clear-end:${share("clear") * 100}%;--delayed-end:${(share("clear") + share("delayed")) * 100}%;--canceled-end:${(share("clear") + share("delayed") + share("canceled")) * 100}%">
        <div><strong>${number(snapshot.total)}</strong><span>${text("reportedTrips")}</span></div>
      </div>
      <ul class="network-legend">${categories.map(([key, label]) => `<li class="network-category network-${key}">
        <span class="network-swatch" aria-hidden="true"></span><span>${text(label)}</span>
        <strong>${number(snapshot[key])}</strong><span class="network-share">${snapshot.total ? percent(share(key)) : "—"}</span>
      </li>`).join("")}</ul>
    </div>${snapshot.total ? "" : `<p class="network-empty">${text("emptySnapshot")}</p>`}`;
    if (error) chart += `<p class="network-warning">${text(error)}</p>`;
    if (snapshot.feedError || snapshot.feed.some(status => status.loaded && Date.now() - status.timestamp * 1000 > 300000)) {
      chart += `<p class="network-warning">${text("networkStale")}</p>`;
    }
  }
  document.getElementById("network-overview").innerHTML = `<section class="network-card" aria-labelledby="snapshot-heading">
    <h2 id="snapshot-heading">${text(error && snapshot ? "lastSnapshot" : "snapshotTitle")}</h2>
    <p class="network-progress" role="status">${pending ? text("networkLoading") : ""}</p>
    ${chart}<p class="network-note">${text("snapshotNote")}</p>
  </section>`;
  const details = [
    ["feedProduced", date(feed?.timestamp * 1000)], ["lastChecked", date(checkedAt)],
    ["feedUpdates", count(feed?.updates)], ["matchedUpdates", count(feed?.matched)], ["unmatchedUpdates", count(feed?.unmatched)],
  ];
  document.getElementById("network-feed-details").innerHTML = details.map(([label, value]) => `<div><dt>${text(label)}</dt><dd>${escape(value)}</dd></div>`).join("");
}
