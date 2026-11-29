# Ghar Ka Khana

Plan breakfast & lunch (cooked together in the morning) or dinner, pick dishes and the number of people,
and send the order to the cook on WhatsApp in Hindi. The site is in English.

Plain HTML, CSS and JavaScript. No build step.

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | The app (screens, design, Hindi message) |
| `data.js` | Starter veg menu with English + Hindi names, default settings |
| `store.js` | Saves the menu and settings: on the phone, or shared through Firebase |
| `firebase-config.js`, `cloud.js`, `firestore.rules` | Shared menu between both brothers (optional) |
| `design-reference/` | The Stitch designs this was built from (not deployed) |

## Run it on your computer

ES modules need a web server (opening `index.html` directly won't work):

```sh
cd ~/ghar-ka-khana
python3 -m http.server 8000
```

Open http://localhost:8000. To try it on your phone, use your Mac's IP on the same Wi-Fi, e.g. `http://192.168.1.20:8000`.

## Two modes

1. **On this phone (default).** Works straight away. Menu and settings are saved in the browser of each phone.
2. **Shared menu.** Both brothers sign in with Google and see the same menu, cook's number and family names, live.

## Turn on the shared menu (Firebase, free)

1. Go to https://console.firebase.google.com, **Add project** (Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable.**
3. **Build → Firestore Database → Create database** (production mode, a region near you, e.g. `asia-south1`).
4. **Project settings (gear) → Your apps → Web (`</>`)** → register an app → copy the `firebaseConfig` object
   into `firebase-config.js` (replace `null`).
5. Open `firestore.rules`, put your two real Google emails in place of the placeholders.
6. Deploy (this also hosts the site):
   ```sh
   npm install -g firebase-tools
   firebase login
   firebase use --add          # pick the project you created
   firebase deploy
   ```
   The site is then live at `https://<project-id>.web.app`.
7. Open the site, **Continue with Google**. The first sign-in creates the shared menu from the starter list.
8. In **Settings → Family**, add each brother's Google email so the app greets the right person.

If you host somewhere other than Firebase Hosting, add that domain under
**Authentication → Settings → Authorized domains**.

## Hosting without Firebase

Any static host works for the on-phone mode: drag the folder onto https://app.netlify.com/drop, or push it to a
GitHub repo and turn on GitHub Pages.

## Add to home screen

- **iPhone (Safari):** Share → Add to Home Screen.
- **Android (Chrome):** ⋮ → Add to Home screen / Install app.

## How the message is built

- Every dish has an English name (shown in the app) and a Hindi name (sent to the cook). If the Hindi name is empty, the English name is sent.
- Breakfast & Lunch together shows two lists, नाश्ता and दोपहर का खाना. If only one has dishes, only that one is sent.
- Dishes with steps or a video link get a "Send recipe" switch on the Review screen. "Always send recipe" on the dish turns it on by default.
- The note is sent as typed.
- The "missing ingredients" line uses the Hindi names from Settings → Family and can be turned off there.
- The WhatsApp button opens `wa.me/<cook's number>` with the message filled in. With no number saved, WhatsApp asks which chat to use.

## Adding non-veg later

Add a dish and set **Type → Non-veg**. It shows with a red dot. To add many at once, add them to `SEED_DISHES` in
`data.js` with `veg: false`. Settings → Reset menu loads that list again, but it replaces the current menu.

## Publishing an update

Run `./bump-version.sh`, then commit and push. GitHub Pages lets phones cache files for 10 minutes, so updates show up within about 10 minutes of pushing.
