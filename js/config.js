// Everything you need to change before release lives in this file.
export const CONFIG = {
  // ---- Android app (AdMob). Your own ad units. While testing is true the app
  // shows Google's sample ads and earns nothing; set it to false for release.
  // The AdMob APP id (with a ~) goes in android/app/src/main/res/values/strings.xml
  admob: {
    testing: true, // set to false only for the Play Store release
    banner: 'ca-app-pub-2614783050967807/3585304908',
    interstitial: 'ca-app-pub-2614783050967807/8095395551',
    rewarded: 'ca-app-pub-2614783050967807/4616003903',
  },
  // ---- Website version (AdSense H5 Games Ads). Put your publisher id here,
  // e.g. 'ca-pub-1234567890123456'. Empty means no web ads are requested.
  adsense: { client: '', testing: true },
  // One interstitial after every N finished runs, never closer than minGapSec.
  interstitialEvery: 3,
  minGapSec: 120,
  privacyUrl: 'privacy.html',
};
