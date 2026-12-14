# Kino

A Finnish movie browser for GitHub Pages. This branch is independent of the disk usage tool on `main`.

## Run locally

Clone the website branch and start an HTTP server.

```sh
git clone --branch gh-pages --single-branch https://github.com/zcvrdm77fr-dotcom/diskdelta.git kino
cd kino
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [localhost:8080](http://localhost:8080/). The website needs no build or API keys. Artwork, remote search and streaming require an internet connection.

## Use

- Choose **Ilmaiset** for free playback. Filter by genre or source and select **Katso ilmaiseksi**. If embedding is unavailable, the player has a link to the original service.
- Choose **Elokuvat** to browse the full collection. Use **Arvo elokuva** to pick randomly from the current filters.
- Press `/` to search by title. The local catalog also matches original titles, directors and cast where available. Press Escape to close the player or clear the search.
- Use **Lisää listalle** to save movies. The watchlist and Blender playback positions are stored locally in the current browser.

## Content

The catalog snapshot was prepared on 14 December 2026.

- [Finna](https://api.finna.fi/) and [Elonet](https://elonet.finna.fi/) supply the Finnish film records and embedded players. Only records with an embedded full film are included.
- [Blender Studio](https://studio.blender.org/films/) provides the short films. Each film links to its original video page.
- Other full-length videos and trailers use official publisher embeds on YouTube. Regional and embedding restrictions may apply.
- [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) provides live movie search and film information. Artwork is loaded from Metahub, TMDB, Finna and Blender. Rights remain with their respective owners.
- Provider links reflect Finnish availability at the time of collection. Confirm availability and pricing through the film's [JustWatch Finland](https://www.justwatch.com/fi) link or the provider.
- DM Sans is distributed under the [SIL Open Font License](OFL.txt).

## Publish

[GitHub Pages settings](https://github.com/zcvrdm77fr-dotcom/diskdelta/settings/pages) should serve the root of `gh-pages` using **Deploy from a branch**. All asset references are relative. Keep site changes on this branch.
