# Kino

A Finnish movie and series browser on [GitHub Pages](https://zcvrdm77fr-dotcom.github.io/diskdelta/). This branch is independent of the disk usage tool on `main`.

## Run locally

Clone the website branch and start an HTTP server.

```sh
git clone --branch gh-pages --single-branch https://github.com/zcvrdm77fr-dotcom/diskdelta.git kino
cd kino
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/). The website needs no build or API keys. Artwork, remote search and streaming require an internet connection.

## Use

- Open any film or series and select **VidSrc**. The external player opens in a new tab when selected. Existing watch options remain available.
- On a series, use the built-in episode picker or choose a specific episode from the guide. The season and episode fields in the series details also work when a guide cannot be loaded.
- If a title has no known identifier, pick the right result by title and year or enter an IMDb title ID or numeric TMDB ID. **Vaihda tunniste** lets you fix a mismatch. Overrides are saved only in the current browser.

- Choose [Ilmaiset](https://zcvrdm77fr-dotcom.github.io/diskdelta/#ilmaiset) for films and episodes with embedded players. Select **Katso ilmaiseksi** for a film or choose a season and episode. Each of these players links to its original service in case playback is restricted.
- Browse **Elokuvat** and **Sarjat** by genre, provider or viewing method. Choose **Ilmaiset** to limit results to the original free collection. **Arvo** picks a title from the filtered list.
- [Ilmaisia sarjoja](https://zcvrdm77fr-dotcom.github.io/diskdelta/#jaksot) shows series with at least one embedded episode. Episode counts apply to Kino. More episodes may be available on the provider’s page. Availability varies by service.
- Press `/` to search by title. The local catalog also matches original titles, directors and cast where available. Press Escape to close the player or clear the search.
- Use **Lisää listalle** to save films and series. The watchlist, last opened episodes and Blender playback positions are stored locally in the current browser.

## Content

The 14 December 2026 snapshot contains 2,016 films including shorts and 1,583 series. The original free collection links to 621 films and 459 episodes from 261 series. The site stores metadata and links. Video files stay with their publishers.

- [Yle Areena](https://areena.yle.fi/) supplies additional films, episodes and images. The site hides embedded videos after their known expiry times. Some titles require a sign-in or a specific viewing region.

- [Finna](https://api.finna.fi/) and [Elonet](https://elonet.finna.fi/) supply the Finnish film records and embedded players. Only records with an embedded full film are included.
- [Blender Studio](https://studio.blender.org/films/) provides the short films. Each film links to its original video page.
- Other full-length videos and trailers use official publisher embeds on YouTube. Regional and embedding restrictions may apply.
- [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) provides live movie and series search, ratings and episode guides. Results beyond the local catalog may only have links to availability searches. Artwork is loaded from Metahub, JustWatch, Yle, TMDB, Finna and Blender. Rights remain with their respective owners.
- Provider links reflect Finnish availability at the time of collection. Confirm availability and pricing through the title's [JustWatch Finland](https://www.justwatch.com/fi) link or the provider.
- DM Sans is distributed under the [SIL Open Font License](OFL.txt).

## Optional external player

The VidSrc integration in [vidsrc.js](vidsrc.js) uses the documented movie, series and episode URL formats. [title-ids.js](title-ids.js) maps local identifiers to IMDb title IDs, matched using title, year, release type, runtime and provider metadata. Catalog keys beginning with tm, ts, fi, tv and bl are internal identifiers. They must never be treated as numeric TMDB IDs. Remote search can also supply IMDb IDs. A match does not establish that the video is available or licensed.

Kino links directly to the player in a new tab with no opener or referrer. The external service may show ads, contact other domains or reject playback. The catalog does not load the player in an iframe. Only an explicit click opens VidSrc. The counts for the free collection exclude VidSrc.

## Publish

[GitHub Pages settings](https://github.com/zcvrdm77fr-dotcom/diskdelta/settings/pages) should serve the root of `gh-pages` using **Deploy from a branch**. All asset references are relative. Keep site changes on this branch.
