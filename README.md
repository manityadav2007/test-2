# Weather Report • Real-Time Weather & Interactive 3D Map Cockpit

A production-grade, high-craft meteorological cockpit and real-time weather analytics web application inspired by Apple Weather, Windy.com, and Ventusky. Engineered with an obsidian slate design system, live 3D terrain globe, RainViewer radar tiles, and Open-Meteo meteorological APIs.

## 🌦️ Key Features

- 🌍 **Interactive 3D Globe & Terrain Map**: Powered by MapLibre GL JS with custom dark raster tiles, smooth camera fly-to transitions on city search, and 3D pitch/tilt controls.
- 📡 **Live Weather Radar & Cloud Overlay**: Integrates the RainViewer API with animated radar frame playback timeline scrubber for live precipitation tracking.
- 💨 **Atmospheric Wind Stream Canvas**: Synchronized HTML5 Canvas particle simulation rendering real-time wind speed, direction, and vector flows.
- 🌡️ **Comprehensive Open-Meteo Integration**: 
  - Real-time Geocoding and instant city search with autocomplete.
  - Current conditions (temperature, feels-like, humidity, pressure, visibility, UV index, sunrise/sunset).
  - 24-hour hourly forecast curve charts with interactive hover scrubbers.
  - 7-day daily forecast outlook.
- 🍃 **Air Quality Intelligence**: Live AQI index, PM2.5, PM10, and Ozone breakdown.
- 🧭 **Tactical HUD & Compass**: Wind direction compass rose and responsive meteorological instrument panels.

## 🛠️ Tech Stack & Architecture

- **Core**: Vanilla ES6+ JavaScript, HTML5 Canvas, SVG
- **Mapping**: MapLibre GL JS (`v3.6.2`) via CDN
- **Styling**: Tailwind CSS v3 (Utility classes) + custom CSS variables
- **Typography**: Inter (UI) & JetBrains Mono (Tabular numerals)
- **APIs**: Open-Meteo Weather, Air Quality, & Geocoding APIs; RainViewer Public Weather Maps

## 🚀 Zero-Config Deployment (GitHub Pages Compatible)

This application is built as a self-contained static web app with `index.html`, `style.css`, and `app.js` located directly at the repository root. No server-side runtime or complex build step is required.

1. Enable **GitHub Pages** in your repository settings.
2. Set the deployment source to the `main` branch (root `/`).
3. Access your live weather cockpit instantly at `https://<username>.github.io/<repo-name>/`.

---
Engineered by Verven AI.