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

- Choose [Ilmaiset](https://zcvrdm77fr-dotcom.github.io/diskdelta/#ilmaiset) for films and episodes with embedded players. Select **Katso ilmaiseksi** for a film or choose a season and episode. Each player links to the original service in case playback is restricted.
- Browse **Elokuvat** and **Sarjat** by genre, provider or viewing method. Choose **Katso tässä** to limit results to titles with a player. **Arvo** picks a title from the filtered list.
- [Ilmaisia sarjoja](https://zcvrdm77fr-dotcom.github.io/diskdelta/#jaksot) shows series with at least one embedded episode. Episode counts apply to Kino. More episodes may be available on the provider’s page. For subscription series, choose the episode on the provider’s site.
- Press `/` to search by title. The local catalog also matches original titles, directors and cast where available. Press Escape to close the player or clear the search.
- Use **Lisää listalle** to save films and series. The watchlist, last opened episodes and Blender playback positions are stored locally in the current browser.

## Content

The 14 December 2026 snapshot contains 2,016 films including shorts and 1,583 series. The page uses third-party players for 621 films and 459 episodes from 261 series. The site stores metadata and links. Video files stay with their publishers.

- [Yle Areena](https://areena.yle.fi/) supplies additional films, episodes and images. The site hides embedded videos after their known expiry times. Some titles require a sign-in or a specific viewing region.

- [Finna](https://api.finna.fi/) and [Elonet](https://elonet.finna.fi/) supply the Finnish film records and embedded players. Only records with an embedded full film are included.
- [Blender Studio](https://studio.blender.org/films/) provides the short films. Each film links to its original video page.
- Other full-length videos and trailers use official publisher embeds on YouTube. Regional and embedding restrictions may apply.
- [Cinemeta](https://v3-cinemeta.strem.io/manifest.json) provides live movie and series search, ratings and episode guides. Results beyond the local catalog may only have links to availability searches. Artwork is loaded from Metahub, JustWatch, Yle, TMDB, Finna and Blender. Rights remain with their respective owners.
- Provider links reflect Finnish availability at the time of collection. Confirm availability and pricing through the title's [JustWatch Finland](https://www.justwatch.com/fi) link or the provider.
- DM Sans is distributed under the [SIL Open Font License](OFL.txt).

## Publish

[GitHub Pages settings](https://github.com/zcvrdm77fr-dotcom/diskdelta/settings/pages) should serve the root of `gh-pages` using **Deploy from a branch**. All asset references are relative. Keep site changes on this branch.
