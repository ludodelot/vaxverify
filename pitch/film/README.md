# Pitch film

Watch it on [YouTube](https://youtu.be/4nDIK0jP5FQ).

`vax-verify-film.mp4` (2:46, 1920×1080, English voice-over) is too large for the repository, so it is published as an asset of the [v1.0 release](https://github.com/ludodelot/vaxverify/releases/tag/v1.0).

```sh
curl -L -o pitch/film/vax-verify-film.mp4 \
  https://github.com/ludodelot/vaxverify/releases/download/v1.0/vax-verify-film.mp4
```

The slide deck in [`../slides/`](../slides/) plays the local copy when it exists and falls back to the release file otherwise.

`vax-verify-film.srt` holds the English subtitles. Both files are rendered by the film engine in [`../video/film/`](../video/film/).
