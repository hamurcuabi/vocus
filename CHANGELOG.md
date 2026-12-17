# Changelog

The important changes of each version, newest first. The format follows [Keep a Changelog](https://keepachangelog.com), and versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Fixed

- A review the AI left out of its answer got keyword labels and was marked as analyzed. It now waits for the next batch, and refreshing stops with a message if the AI keeps leaving reviews out.
- An empty list from the AI no longer counts as a broken answer.

### Added

- Tests for fetching and analyzing reviews, with made-up stores and a made-up AI.

## [0.1.0] - 2026-12-17

The first public version.

- Reviews from the App Store and Google Play, with AI analysis, search, statuses and reply drafts
- Overview, monthly report as a PDF, insights and releases
- Customer Lab and Feature Lab
- Gemini, OpenAI, Claude, Ollama and other services with the OpenAI format
- English and Turkish, light and dark
- `npx vocus-app`, and apps for Mac, Windows and Linux

[Unreleased]: https://github.com/hamurcuabi/vocus/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/hamurcuabi/vocus/releases/tag/v0.1.0
