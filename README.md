# Gully Scoreboard

A mobile-first, local-first scoreboard for casual cricket, football, and badminton games. Set up teams and rules, score a match, and keep local match history. Optional Firebase features let friends view a shared match, RSVP, vote for an MVP, and watch match clips.

## Live site

[gullyscorecard.vercel.app](https://gullyscorecard.vercel.app/)

## Run locally

The app is static and has no package installation step. From this folder, run:

```powershell
py -m http.server 8000
```

Open <http://127.0.0.1:8000>. A local HTTP server is needed for service-worker/offline behavior; use HTTPS when sharing with phones.

## Configure Firebase

The app reads browser configuration from `env/firebase-config.js`. Start with `env/firebase-config.example.js` and fill in your Firebase Web App values. This Vercel static deployment needs that file to be present in the deployed site. It contains public Firebase Web App configuration, not admin credentials; it will be visible to anyone using the site. Never put service-account keys or other private credentials in it.

Then follow [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) to enable Anonymous Authentication, configure Realtime Database, Firestore, and Storage, publish the security rules, and deploy with Firebase Hosting.

The Firebase Web App config (including its API key) is public client configuration, not a secret. Do not put service-account keys, private keys, or other server credentials in this project. Restrict the API key to the APIs and web domains you use; Firebase security rules—not the API key—must protect user data.

## Privacy and data

- Match setup, scoring, rules, and other local app state are stored in this browser's local storage. Clearing browser data removes that local copy, but does not delete Firebase data.
- When a cloud feature is used, the app signs in anonymously and sends the relevant match, schedule/RSVP, or voting data to Firebase. The app does not ask for email or a password, and Firebase Analytics is not initialized.
- Names and RSVP details are self-entered. Anonymous IDs do not verify a person's real identity; clearing browser data can create a new anonymous identity.
- A live-match or RSVP link acts like a bearer link: anyone who gets it may be able to view the associated shared information. Share links privately and do not include sensitive personal information in names, schedules, or match details.
- Uploaded clips can reveal players or bystanders. Upload only clips you have permission to share and get consent from people shown. Clip duration is checked in the browser; the Firebase Storage rules enforce video type and a 20 MB size limit.
- Cloud records and clips are not automatically expired, and the app has no delete controls for shared cloud data. Remove them using the Firebase console when they are no longer needed.
- Review `database.rules.json`, `firestore.rules`, and `storage.rules` before deployment. Never deploy with permissive test rules.

## Project files

- `app.js`, `index.html`, `styles.css` — application UI and local scoring
- `cloud.js` — optional Firebase operations
- `env/firebase-config.example.js` — safe template for local Firebase configuration
- `FIREBASE_SETUP.md` — Firebase setup, deployment, and cost notes
