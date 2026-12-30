# iRail beta

A new frontend for [iRail.be](https://irail.be/beta/), powered by
[@irail/planner](https://github.com/iRail/planner). Plan a Belgian train journey,
look up a train's stops, or check a station's departures and arrivals—all in
your browser, with real-time updates.

This directory contains the application's source. The deployable version is
built into `dist/beta/` at the repository root. The existing production frontend
still lives separately in the root of this repository.

## What you can try

- **Plan a journey:** choose stations and a departure time or arrival deadline.
  Station suggestions understand names in multiple languages and tolerate typos.
- **Explore a train:** click a train in a journey to see its full run on that
  service day, with your section highlighted. Train search accepts numbers such
  as `P8008` and shows headsigns for trains running on the selected day.
- **Explore a station:** click a journey's station to see an hour of arrivals or
  departures at the time you would be there. Selecting a station or train loads
  its overview immediately.
- **Check the network:** open **Network status** for a visual breakdown of
  trains in the next 30 minutes, delays and cancellations, along with feed freshness.
  The page can be bookmarked at `?view=network`.
- **Keep your place:** browser Back/Forward restores searches, overview tabs,
  expanded journey cards and scroll position. URLs can be shared or bookmarked.

Dates use **DD/MM/YYYY** and times use the **24-hour clock in Europe/Brussels**,
even when your device is in another timezone. The interface is available in
English, Dutch, French and German.
Train headsigns also follow the selected language when a translation is
available; otherwise the timetable's published text is shown.

## How it works

The app downloads the open timetable from the
[iRail CDN manifest](https://irail.github.io/iRail-cdn/manifest.jsonld). That
manifest describes Linked Connections 2.0-alpha timetable files in Apache Arrow
format and identifies the NMBS/SNCB GTFS Realtime feed.

`@irail/planner` reads these sources and calculates journeys in a Web Worker,
keeping the interface responsive. Station search, station boards and train runs
also come from the planner library. There are no calls to the iRail API, no API
keys to configure, and no application server to run.

The **Network status** page combines the Arrow timetable with real-time updates
for a rolling 30-minute window. A train is included if it has a scheduled
departure at any station in that window, and is counted once per source and
service day. Scheduled times define the window so delayed departures and
canceled trains stay in the count. Any positive delay at an included departure
or its following arrival counts as delayed; whole-train cancellations take
priority. Trains without a matching real-time update appear separately in gray.

A dedicated worker uses the planner's public core to scan overlaid connections,
including cancellations. It caches the source and connection pages, refreshes
the feed, and advances the window every 30 seconds while the network page is
visible and automatic updates are enabled. Feed diagnostics remain in a separate
panel; they are not the denominator of the chart. Windows outside timetable
coverage show an error instead of an empty network.

While the tab is visible, the app checks for updates every 30 seconds, including
when you are on a different page. When the feed changes, it refreshes the results
while preserving expanded journey cards. If the feed cannot be reached, the last
available data stays in use and the network page warns about stale updates.
If the timetable scan fails, the previous window remains visible with its
original timestamps and a warning. Automatic updates and manual refresh can be
controlled on that page.

Train autocomplete has its own worker. It uses the planner's public core to
scan connections for the selected service day, rather than suggesting every
train number found in the timetable. Its index is reused until the day or the
real-time feed version changes.

Language preferences and recent routes are stored locally in the browser.
Journey calculations and navigation state are handled on the device; timetable
and real-time data are downloaded from their publishers.

## Run it locally

Use **Node.js 22.12 or newer** and npm. Run all commands below from the
**repository root**, one directory above this README:

```sh
npm ci
npm run dev:beta
```

Open the local URL printed by Vite. The development server serves this
directory as its app root, so the planner appears at `/` on that server.
Development uses the live timetable and real-time sources; an internet
connection is needed to load them.

To preview a production build:

```sh
npm run build:beta
npm run preview:beta
```

Open the preview URL printed by Vite. Serve the build through HTTP or HTTPS;
opening `index.html` directly with `file://` is not the supported setup for its
JavaScript modules and workers.

## Find your way around the source

| File | Purpose |
| --- | --- |
| [`index.html`](index.html) | App header, journey form, station and train tabs, and mobile install metadata. |
| [`app.js`](app.js) | Planner client, autocomplete, result rendering and real-time updates. |
| [`train-search-worker.js`](train-search-worker.js) | Train suggestions filtered by service day, with headsigns. |
| [`navigation.js`](navigation.js) | Browser history, cached views and restoration of navigation state. |
| [`network-status.js`](network-status.js) | Network snapshot chart, feed coverage and freshness details. |
| [`network-status-worker.js`](network-status-worker.js), [`network-window.js`](network-window.js) | Timetable scans and unique train counts for the next 30 minutes. |
| [`calendar.js`](calendar.js) | Calendar file (`.ics`) for a journey. |
| [`time.js`](time.js), [`date-time.js`](date-time.js), [`date-time-controls.js`](date-time-controls.js) | Belgian timezone handling, date validation and date/time pickers. |
| [`i18n.js`](i18n.js) | Interface translations. |
| [`base.css`](base.css), [`styles.css`](styles.css) | The existing iRail visual style and beta-specific styling. |
| [`public/`](public/) | Files copied into the build, including the app manifest and icons. |

The planner dependency is installed from npm and pinned in the root
[`package.json`](../package.json) and [`package-lock.json`](../package-lock.json).
The build needs no neighboring planner checkout.

## Check a change

```sh
npm test
npm run build
```

Unit tests cover date and time handling, station match labels and network snapshot counts. Browser interactions and visual layout
are checked manually using `npm run dev:beta` or a production preview with
`npm run preview:beta`. Check journey searches, autocomplete, station and train
navigation, Back/Forward, and mobile layouts in the browser.

## Build and deployment

[`vite.beta.config.js`](../vite.beta.config.js) bundles the app and its workers
with relative asset URLs. `npm run build:beta` creates `dist/beta/`; generated
output is ignored by Git.

For the whole website, `npm run build` packages the existing root frontend and
its station/RDF pages alongside the beta. The
[Pages workflow](../.github/workflows/pages.yml) generates fresh station data,
runs the checks, builds the site and publishes `dist/` to GitHub Pages. See the
[repository setup instructions](../README.md#build-and-publication) for station
data generation and Pages configuration.

The **contents of `dist/beta/`** can later be deployed at the domain root. Asset
paths, workers, the manifest and app links are relative, so the compiled app is
self-contained. Existing station pages, RDF resources and custom-domain setup
can be retained separately when making that switch.

## Install on a phone

From the deployed HTTPS site, use your Android browser's **Install app / Add to
Home screen**, or Safari's **Share → Add to Home Screen** on iPhone. The app is
named **iRail beta** and opens in a standalone window.

[`site.webmanifest`](public/site.webmanifest) includes regular and maskable
icons, a relative app identity and scope, and shortcuts to the three views.
The iPhone home-screen icon is supplied separately in the HTML. The icons are
derived from the existing vector logo and are included in the source.

Installation does not provide an offline timetable. The app has no service
worker and needs a connection to download timetable data from its publisher. Train
composition and crowding information are not currently available through this
frontend.

## Build something of your own

The UI is one example of what you can build with
[@irail/planner](https://github.com/iRail/planner). Explore its documentation to
use the same planning, station and train capabilities in another application.
Ideas, bug reports and contributions are welcome in the
[iRail.be repository](https://github.com/iRail/irail.be).
