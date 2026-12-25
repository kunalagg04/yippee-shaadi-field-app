# YiPPee! Shaadi field app (demo)

A phone-first demo for a wedding noodle-sampling programme. It runs on made-up sample data in the browser: there is no server and nothing is saved.

**Live demo:** https://kunalagg04.github.io/yippee-shaadi-field-app/

The main page is the login for Acquisition Managers (AMs). WPP and ITC use the **Admin login** button at the top, or go straight to `#admin`. The demo asks for a login ID and password. Ask the owner of this repository for one. The login only keeps casual visitors out; the code and its made-up data are public.

## What it shows

- **Attendance:** a daily photo with location.
- **Onboarding:** caterer sign-off with event venues and event IDs, then training.
- **Free Sampling and Paid Sampling:** a step-by-step event report with photos, stock, guests and a partner score out of 100.
- **Your day:** five tagged photos a day build a live map, timeline and summary. Admins see every AM's day.
- **Location on every photo:** asked for once, and can be switched off in the profile menu. It stays in the browser.
- **Admin (WPP and ITC):** leads, event edits, training dates, attendance and team.

## Run it locally

No build step. Serve the folder with any static server:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

Fonts: Host Grotesk and Mukta (SIL Open Font License). Icons: Lucide (ISC). Map: © OpenStreetMap contributors. View library: Preact with htm.
