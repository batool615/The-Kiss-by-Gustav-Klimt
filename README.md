# The Kiss — When Art Meets Code

A cinematic ASCII art recreation of Gustav Klimt’s iconic painting **The Kiss** (1907–1908), brought to life through JavaScript, golden particles, and optional music.

![ASCII recreation of The Kiss](preview.jpg)

## Live demo

[Open the interactive artwork](https://batool615.github.io/The-Kiss-by-Gustav-Klimt/)

## About the project

The Kiss is a tribute to Klimt’s Golden Period, reimagining the painting's elaborate patterns, golden robes, and flower-filled meadow as a generative ASCII animation. The drawing is built from character cells, traced shapes, seeded textures, and layers of light, rather than displaying a static copy of the painting.

## Features

- Seven-stage, 42-second artwork reveal with continuously glowing particles.
- 1080 × 1920 vertical canvas (9:16).
- Minimal interface and a single **Download Video** button.
- Optional local audio, synchronized to the animation.
- Browser-based video export: MP4 where supported, with WebM fallback.

## Run locally

1. Clone or download this repository.
2. Open `index.html` in a modern browser.
3. Watch the drawing appear. To add a soundtrack, click the artwork and select an audio file you have permission to use.
4. Click **Download Video** to record the animation from the beginning. Keep the tab open until the download completes.

Audio files are processed locally in the browser and are never uploaded. No copyrighted soundtrack is distributed with this repository.

## Technologies

HTML5 · CSS3 · JavaScript · Canvas 2D · Web Audio API · MediaRecorder

## Artwork credit

Original painting: Gustav Klimt, *The Kiss* (1907–1908). This project is a creative-coding interpretation of the artwork.
