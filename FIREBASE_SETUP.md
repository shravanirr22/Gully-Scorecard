# Firebase setup for Gully Scoreboard

The app stays local-first until a Firebase project is configured. The Firebase web config is public client configuration, not a server secret; never put service-account keys in the app.

## Configure a project

1. Create a Firebase project and register a Web app.
2. Enable **Authentication → Sign-in method → Anonymous**.
   Add your deployed HTTPS domain (and `127.0.0.1` if testing the local preview) to Authentication's authorized domains.
3. Create a **Realtime Database** and a **Cloud Firestore** database.
4. Enable **Cloud Storage**. Firebase currently requires the Blaze billing plan for new Storage buckets.
5. Copy `env/firebase-config.example.js` to `env/firebase-config.js` and fill it with the Web app config, retaining these fields:
   `apiKey`, `authDomain`, `databaseURL`, `projectId`, `storageBucket`, and `appId`.
   This file is served to browsers and is public configuration, not a secret `.env` file. Do not put service-account keys here. Restrict the Firebase API key to the APIs and websites you use.
6. Publish the rules from `database.rules.json`, `firestore.rules`, and `storage.rules`. The Storage rules use Firestore to verify that only the match owner can upload clips.
7. In the Firebase CLI, select your project and deploy:

   ```text
   firebase login
   firebase use --add
   firebase deploy
   ```

The included Hosting config serves this folder. Use HTTPS Hosting for share links; browser clipboard, authentication, and media APIs require a secure context on phones.

## Access and cost notes

- Each browser gets an anonymous Firebase identity. The match owner alone can write the live scoreboard; viewers can read it. RSVPs can be changed by the same anonymous browser identity.
- Shared MVP votes are one per anonymous Firebase identity and the selected voter cannot vote for the selected nominee. Anonymous identity is not verified: someone can clear browser data or claim another player's nickname. Do not treat this as fraud-proof voting.
- Clips are capped in the app at 10–15 seconds and 20 MB. Storage security rules enforce the size cap and match-owner upload permission.
- Clips and shared match/schedule records remain in Firebase until you remove them; this app does not yet automatically expire old data.
- Realtime Database, Firestore, Hosting, and Storage have separate quotas and billing. Video views can use bandwidth quickly. Set budget alerts, but remember that alerts notify rather than hard-stop usage.
- Current plan limits and regional prices can change; recheck the [Firebase pricing page](https://firebase.google.com/pricing) before enabling Blaze.
