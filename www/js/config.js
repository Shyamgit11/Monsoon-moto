// Everything you need to change before release lives in this file.
export const CONFIG = {
  // ---- Android app (AdMob). These are Google's public TEST units: they show
  // sample ads and earn nothing. Replace all three with your own AdMob units.
  // The AdMob APP id (with a ~) goes in android/app/src/main/res/values/strings.xml
  admob: {
    testing: true, // set to false together with your real ids
    banner: 'ca-app-pub-3940256099942544/6300978111',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  // ---- Website version (AdSense H5 Games Ads). Put your publisher id here,
  // e.g. 'ca-pub-1234567890123456'. Empty means no web ads are requested.
  adsense: { client: '', testing: true },
  // One interstitial after every N finished runs, never closer than minGapSec.
  interstitialEvery: 3,
  minGapSec: 120,
  privacyUrl: 'privacy.html',
};
