// Bundled to www/native.js. Loaded only inside the Android app.
import { AdMob, BannerAdSize, BannerAdPosition, AdmobConsentStatus, RewardAdPluginEvents, InterstitialAdPluginEvents, MaxAdContentRating } from '@capacitor-community/admob';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
let cfg, canAsk = false, rewardReady = null, interReady = null, bannerMade = false;
const loadReward = () => (rewardReady = AdMob.prepareRewardVideoAd({ adId: cfg.rewarded, isTesting: cfg.testing }).then(() => true, () => false));
const loadInter = () => (interReady = AdMob.prepareInterstitial({ adId: cfg.interstitial, isTesting: cfg.testing }).then(() => true, () => false));
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(false), ms))]);
// Attach listeners first, then show; settle once when the ad closes or fails.
async function present(events, show) {
  const hs = []; let earned = false, settle; const done = new Promise(r => (settle = r));
  hs.push(await AdMob.addListener(events.Dismissed, () => settle())); hs.push(await AdMob.addListener(events.FailedToShow, () => settle()));
  if (events.Rewarded) hs.push(await AdMob.addListener(events.Rewarded, () => { earned = true; }));
  show().catch(() => settle()); await done; hs.forEach(h => h.remove()); return earned;
}
window.NativeAds = {
  privacyRequired: false,
  async init(c) {
    cfg = c; let info = await AdMob.requestConsentInfo().catch(() => null);
    if (info && info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) info = await AdMob.showConsentForm().catch(() => info);
    canAsk = info ? info.canRequestAds !== false : false; this.privacyRequired = info?.privacyOptionsRequirementStatus === 'REQUIRED';
    if (!canAsk) return; await AdMob.initialize({ initializeForTesting: cfg.testing, maxAdContentRating: MaxAdContentRating.ParentalGuidance }); loadReward(); loadInter();
  },
  async rewarded() { if (!canAsk) return false; if (!(await within(rewardReady, 6000))) { loadReward(); return false; } const ok = await present(RewardAdPluginEvents, () => AdMob.showRewardVideoAd()); loadReward(); return ok; },
  async interstitial() { if (!canAsk) return; if (await within(interReady, 300)) await present(InterstitialAdPluginEvents, () => AdMob.showInterstitial()); loadInter(); },
  async showBanner() { if (!canAsk) return; if (bannerMade) return AdMob.resumeBanner(); bannerMade = true; return AdMob.showBanner({ adId: cfg.banner, isTesting: cfg.testing, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.TOP_CENTER, margin: 0 }); },
  async hideBanner() { if (bannerMade) return AdMob.hideBanner(); },
  privacyOptions: () => AdMob.showPrivacyOptionsForm(),
};
window.NativeApp = { onBack: f => App.addListener('backButton', f), onState: f => App.addListener('appStateChange', s => f(s.isActive)), exit: () => App.exitApp(), buzz: s => Haptics.impact({ style: s ? ImpactStyle.Heavy : ImpactStyle.Light }).catch(() => {}) };
