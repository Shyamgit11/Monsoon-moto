# Monsoon Moto

An endless 3D motorcycle racer: Three.js game in `www/`, Android app in `android/` (Capacitor 9). All models, textures and sounds are generated in code, so there are no asset licences to manage. Three.js is MIT and the Overpass font is OFL; both licences are included.

## Run it
`npm install`, then `npm run dev` and open http://localhost:8080. Needs Node 24.

## Get the Android build
**On GitHub, nothing to install:** push this folder to a repository with a `main` branch. The included workflow builds a test APK and a release AAB; download them from the run's Artifacts.

**On your computer:** install Android Studio, then `npm install` and `npm run android`. Build > Generate Signed App Bundle.

## Before you publish
1. **Package name.** It is `com.shyamgit11.monsoonmoto` and can never change after the first upload. To change it, edit `capacitor.config.json`, `applicationId` and `namespace` in `android/app/build.gradle`, `strings.xml`, and the folder and first line of `MainActivity.java`.
2. **AdMob.** At admob.google.com add an Android app and create a banner, an interstitial and a rewarded unit. Then:
   - ad unit ids (with `/`) go in `www/js/config.js`, and set `testing: false`
   - the app id (with `~`) goes in `android/app/src/main/res/values/strings.xml`
   - under Privacy & messaging, publish a European regulations message so the consent form can appear
   - never tap your own live ads. Keep `testing: true` while you test.
3. **Privacy policy.** Add your email in `www/privacy.html` and host the page at a public URL.
4. **app-ads.txt.** Put the line AdMob gives you at the root of the website named in your Play listing.
5. **Signing key.** Make it once, back it up, and never commit it:
   `keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias moto`
   - Local: create `android/keystore.properties` with `storeFile` (absolute path), `storePassword`, `keyAlias`, `keyPassword`
   - GitHub: add secrets `KEYSTORE_BASE64` (`base64 -w0 release.jks`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`
6. **Play Console.** Upload the AAB to a closed test. Personal accounts created after 13 November 2023 need 12 testers opted in for 14 days in a row before production. Text and answers are in `store/listing.md`; images are in `store/`.
7. **Test on real phones**, including a cheap one, before rollout.

## AdSense
AdSense pays for ads on websites, AdMob for ads in Android apps, so the app uses AdMob. If you also host the game on your own approved site, put your `ca-pub-...` id in `www/js/config.js` to turn on AdSense H5 Games Ads there.

## Where things are
| File | What it does |
|---|---|
| `www/js/config.js` | Ad ids and how often ads show |
| `www/js/main.js` | Game rules, controls, camera, render pipeline |
| `www/js/world.js` | Zones, road, sky, scenery, tunnels |
| `www/js/bike.js`, `traffic.js` | Models |
| `www/js/shaders.js`, `particles.js` | Fog, road bending, GPU rain, spray and sparks |
| `src/native.js` | AdMob, consent, back button, vibration |
