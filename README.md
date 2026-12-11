# Weather Dashboard AI

STTGK3013 Mobile Web Programming (A261), Assignment 2.

**Student:** Muhammad Aizat bin Saidi (306768), Universiti Utara Malaysia

This is a mobile weather app built with Ionic. You search for a town or city and the app shows the live current weather and a five-day forecast chart (3-hour intervals). An AI assistant answers questions about the weather data for that location.

## Tech stack

- HTML, CSS, JavaScript and Ionic (loaded from a CDN)
- OpenWeatherMap: the Current Weather and 5 Day / 3 Hour Forecast APIs
- Chart.js for the forecast charts
- Google Gemini API for the AI assistant
- Capacitor to build the Android APK

## Project structure

```
www/                 Web app (Capacitor webDir)
  index.html
  css/style.css
  js/app.js
  js/config.example.js   Template for API keys
ai-conversations/    AI chat logs used during development (submission requirement)
screenshots/         App screenshots for submission
capacitor.config.json
package.json
```

## Setup

1. Copy `www/js/config.example.js` to `www/js/config.js` and paste your OpenWeatherMap and Gemini API keys. `config.js` is gitignored, so the keys are never committed.
2. Run `npm install`.
3. To preview in the browser, run `npm run serve` and open http://localhost:8100.

## Build the Android APK

```
npx cap add android      # first time only
npx cap sync android
npx cap open android     # then Build > Build APK(s) in Android Studio
```
