import { dateAndTime } from "./time.js";
import { isoToDateInput } from "./date-time.js";

export function networkSnapshot(feed) {
  if (!feed?.timestamp || feed.supported === false) return null;
  const { matched, delayed, canceled } = feed;
  if (![matched, delayed, canceled].every(value => Number.isInteger(value) && value >= 0)
    || delayed + canceled > matched) return null;
  return { total: matched, clear: matched - delayed - canceled, delayed, canceled };
}

const escape = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderNetworkStatus({ feed, kind, t, language, checkedAt }) {
  const snapshot = networkSnapshot(feed);
  const number = value => new Intl.NumberFormat(language).format(value);
  const percent = value => new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(value);
  const date = value => value ? `${isoToDateInput(dateAndTime(value).date)} · ${new Intl.DateTimeFormat("nl-BE", {
    timeZone: "Europe/Brussels",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(new Date(value))}` : "—";
  const count = value => Number.isInteger(value) && value >= 0 ? number(value) : "—";
  const text = key => escape(t(key));
  let chart = `<p class="network-empty">${text(kind === "loading" ? "loadingLive" : "noSnapshot")}</p>`;
  if (snapshot) {
    const categories = [["clear", "noDelay"], ["delayed", "networkDelayed"], ["canceled", "networkCanceled"]];
    const share = key => snapshot.total ? snapshot[key] / snapshot.total : 0;
    chart = `<div class="network-breakdown">
      <div class="network-donut${snapshot.total ? "" : " is-empty"}" style="--clear-end:${share("clear") * 100}%;--delayed-end:${(share("clear") + share("delayed")) * 100}%">
        <div><strong>${number(snapshot.total)}</strong><span>${text("reportedTrips")}</span></div>
      </div>
      <ul class="network-legend">${categories.map(([key, label]) => `<li class="network-category network-${key}">
        <span class="network-swatch" aria-hidden="true"></span><span>${text(label)}</span>
        <strong>${number(snapshot[key])}</strong><span class="network-share">${snapshot.total ? percent(share(key)) : "—"}</span>
      </li>`).join("")}</ul>
    </div>${snapshot.total ? "" : `<p class="network-empty">${text("emptySnapshot")}</p>`}`;
  }
  document.getElementById("network-overview").innerHTML = `<section class="network-card" aria-labelledby="snapshot-heading">
    <h2 id="snapshot-heading">${text(kind === "stale" ? "lastSnapshot" : "snapshotTitle")}</h2>
    ${chart}<p class="network-note">${text("snapshotNote")}</p>
  </section>`;
  const details = [
    ["feedProduced", date(feed?.timestamp * 1000)], ["lastChecked", date(checkedAt)],
    ["feedUpdates", count(feed?.updates)], ["matchedUpdates", count(feed?.matched)], ["unmatchedUpdates", count(feed?.unmatched)],
  ];
  document.getElementById("network-feed-details").innerHTML = details.map(([label, value]) => `<div><dt>${text(label)}</dt><dd>${escape(value)}</dd></div>`).join("");
}
