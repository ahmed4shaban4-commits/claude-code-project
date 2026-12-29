# طلبات مريم

دفتر مصاريف البيت بالعربي: طلبات يوم بيوم بالكمية والسعر، ومصروف كل شهر، وحساب الشغل والخدمات، وشيت Excel آخر الشهر.

An Arabic (RTL) household expense notebook. The same pages run as a web page and inside a small Android app.

| Folder | What it holds |
|---|---|
| `app/` | The app itself: plain HTML, CSS and JavaScript, no build step. `exceljs.min.js` is ExcelJS 4.4.0 (MIT). |
| `android/` | The Android wrapper (one WebView activity) and `build.sh`, which makes the signed APK. |
| `cloud/` | Accounts and online saving with Firebase, plus the database rules. |
| `3d/` | The Blender scene for Maryam and the vegetables. |
| `tests/` | Browser tests and tests of the Android activity. |

## Try it

Serve `app/` with any static server and open it. Without accounts, data stays in that browser or phone.

## Build the APK

On Ubuntu: `apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java` and a JDK, then:

    MARYAM_KEYS=/path/to/private/folder android/build.sh

The folder holds `maryam.keystore` and `keystore.pass`. They are **not in this repository and must never be**: updates install over the old app only when signed with that key. Raise `versionCode` in `android/AndroidManifest.xml` for each release.

## Turn accounts on

1. Create a Firebase project, enable Email/Password sign-in and Firestore, and publish `cloud/firestore.rules`.
2. Save the web app's config as strict JSON in `cloud/firebase-config.json` (ignored by git) with at least `apiKey`, `projectId` and `appId`.
3. Build the APK. Without that file it builds with no accounts.

Accounts are tested on the emulator and, with `tests/live.test.js`, against the real project: syncing between two devices, edits made offline, and one account being refused another's data.

## Pictures

`python 3d/scene.py hero 1.4 72` and `python 3d/scene.py icons` (needs `pip install bpy pillow numpy`) render to `3d/out/`; then `3d/make_images.py` and `android/icons.py` make the app's images.

## Tests

- `node tests/web.test.js` (needs Playwright)
- `node tests/apk.test.js <unzipped APK folder>`
- `tests/cloud.sh` (needs `firebase-tools`)
- `node tests/live.test.js <unzipped APK folder>` uses the real Firebase project; it makes two throwaway accounts and deletes them
- `tests/java` holds a Robolectric 3.8 test, run with JDK 8

The browser tests print what they see; `ERRS` should be empty, except for the save failure that `apk.test.js` causes on purpose.
