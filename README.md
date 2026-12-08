# Zoning Reporter

Pick a lot on a map and get an AI-written zoning feasibility report by email.

The map opens on Lower Manhattan. Click any lot and the app looks up its address; you can also type or correct the address by hand. Submitting sends the address and coordinates to an automation workflow, which analyzes the site's commercial and logistics feasibility with Google Gemini and emails the result as an HTML report.

Reports are AI-generated and are not official zoning determinations. Check the local zoning authority before making decisions about a property.

## How it works

1. **Frontend (this repo).** A single-page React app. Leaflet renders the map, and a click is reverse-geocoded into an address with Nominatim.
2. **Workflow.** The form posts `address`, `lat` and `lng` to an n8n webhook running on AWS EC2.
3. **Analysis and delivery.** The n8n workflow runs the analysis with Google Gemini and sends the report by email.

The n8n workflow is not part of this repository.

## Stack

- React 19 and Vite
- Tailwind CSS 4
- Leaflet, with OpenStreetMap tiles and Nominatim reverse geocoding
- n8n on AWS EC2, and Google Gemini, for the report

## Run it locally

Requires Node.js 20.19 or later, or 22.12 or later.

```bash
npm install
npm run dev
```

Other scripts:

| Command | What it does |
|---|---|
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Runs Oxlint |

The webhook address is the `WEBHOOK_URL` constant at the top of `src/App.jsx`. Point it at your own workflow to generate reports.

## Map data and usage limits

Map tiles and address lookups come from OpenStreetMap's free public services, © OpenStreetMap contributors. They are meant for light use: the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) apply, including a limit of one address lookup per second. For heavier traffic, switch to a commercial tile and geocoding provider.

## Author

Santiago Castro Mouriño
