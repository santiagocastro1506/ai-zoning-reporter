# Zoning Reporter

Pick a lot on a map and get a zoning feasibility report by email.

The map opens on Lower Manhattan. Click any lot and the app looks up its address; you can also type an address by hand. An n8n workflow then locates the site, pulls the official tax lot record when the site is in New York City, has Google Gemini write an assessment of its commercial and logistics potential, and emails the result as an HTML report.

Reports are not official zoning determinations. The written assessment is AI-generated, and the lot record may lag behind recent changes. Check with the local zoning authority before making decisions about a property.

## The n8n workflow

The workflow is the core of the project. Both files in [n8n/](n8n/) can be imported into any n8n instance.

```
Report request (webhook)
  └ Valid request? ── no ──> 400 "Enter an address and a valid email"
      └ Has map coordinates?
          ├ yes ──────────────────────────────┐
          └ no ─> Geocode address (Nominatim) │
                    └ Address found? ── no ──> 404 "That address could not be found"
                         └ yes ───────────────┤
                                         Resolve site
                                              └ In New York City?
                                                  ├ yes ─> Look up tax lot (MapPLUTO) ─┐
                                                  └ no ────────────────────────────────┤
                                                                         Prepare site context
                                                                              └ Generate assessment (Gemini)
                                                                                  └ Build report email
                                                                                      └ Send report
                                                                                          └ 200
```

What it does at each stage:

1. **Intake.** The webhook receives `address`, `email` and, when the user clicked the map, `lat` and `lng`. Requests without an address or a valid email are rejected with a 400.
2. **Locate the site.** A map click already carries exact coordinates. A typed address is geocoded with Nominatim, and an address with no match returns a 404 with a message the app shows to the user.
3. **Official lot data.** Inside New York City, the point is matched to its tax lot in MapPLUTO, the NYC Department of City Planning dataset. This gives the zoning district, land use, lot and building area, floor area ratios and landmark status. Outside the city, or if the lookup fails, the report continues without it.
4. **Analysis.** Gemini writes the assessment as structured JSON. When a lot record exists, the prompt tells the model to treat it as fact and interpret it; otherwise the model infers the likely zoning and says so.
5. **Delivery.** A Code node builds the HTML email, including the lot record as a table, and the report is sent to the user's address.

External calls retry up to three times. A second workflow, `error-alert.workflow.json`, emails the maintainer the failed node, the error and a link to the execution whenever the report workflow fails.

### Import it

1. In n8n, create a workflow, open the menu and choose **Import from File**. Import `n8n/zoning-report.workflow.json`, then repeat for `n8n/error-alert.workflow.json`.
2. In **Generate assessment**, select your Google Gemini credential and model.
3. In **Send report** and **Email the maintainer**, select your SMTP credential and replace `you@example.com` with your addresses.
4. In the report workflow, open **Settings** and set **Error Workflow** to the error alert workflow.
5. Publish both workflows. The webhook listens at `/webhook/zoning-report`.

## The web app

A single-page React app. Leaflet renders the map, and a click is reverse-geocoded into an address with Nominatim. The webhook address is the `WEBHOOK_URL` constant at the top of `src/App.jsx`; point it at your own n8n instance.

Requires Node.js 20.19 or later, or 22.12 or later.

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the production build locally |
| `npm run lint` | Runs Oxlint |

## Stack

- n8n, self-hosted on AWS EC2
- Google Gemini for the written assessment
- React 19, Vite and Tailwind CSS 4
- Leaflet for the map

## Data sources and usage limits

- **Map tiles and geocoding:** OpenStreetMap's free public services, © OpenStreetMap contributors. They are meant for light use: the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/) apply, including a limit of one lookup per second.
- **Tax lot records:** [MapPLUTO](https://www.nyc.gov/content/planning/pages/resources/datasets/mappluto-pluto-change), published by the NYC Department of City Planning.

## Author

Santiago Castro Mouriño
