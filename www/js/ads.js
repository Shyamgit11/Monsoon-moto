// One ads interface, three back ends:
//   native   - AdMob through the Capacitor plugin (Android app)
//   adsense  - AdSense H5 Games Ads (your own website)
//   free     - no ads at all (GitHub Pages, itch.io, game portals); continuing is a free gift
import { CONFIG } from './config.js';
const native = () => !!window.Capacitor?.isNativePlatform?.();
export class Ads {
  constructor() { this.kind = 'free'; this.runs = 0; this.last = Date.now(); }
  async init() {
    try {
      if (native()) { await import('../native.js'); this.n = window.NativeAds; this.kind = 'native'; await this.n.init(CONFIG.admob); }
      else if (CONFIG.adsense.client) await this.loadAdSense();
    } catch (e) { console.warn('Ads unavailable:', e?.message || e); if (this.kind === 'native') this.broken = true; }
    return this;
  }
  loadAdSense() { this.kind = 'adsense'; window.adsbygoogle = window.adsbygoogle || []; window.adBreak = window.adConfig = o => window.adsbygoogle.push(o); const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CONFIG.adsense.client); if (CONFIG.adsense.testing) s.dataset.adbreakTest = 'on'; s.dataset.adFrequencyHint = CONFIG.minGapSec + 's'; document.head.append(s); window.adConfig({ preloadAdBreaks: 'on', sound: 'on' }); }
  // resolves true only when the player earned the reward
  async rewarded(name) {
    if (this.kind === 'native') return this.broken ? false : this.n.rewarded().catch(() => false);
    if (this.kind === 'adsense') return new Promise(res => { let ok = false, done = false; const end = v => { if (!done) { done = true; res(v); } }; setTimeout(() => { if (!this.shown) end(false); }, 4000); this.shown = false; window.adBreak({ type: 'reward', name, beforeReward: show => { this.shown = true; show(); }, adViewed: () => { ok = true; }, adDismissed: () => { ok = false; }, adBreakDone: () => end(ok) }); });
    return true;
  }
  // called when a run ends; never during play
  async betweenRuns() {
    this.runs++; if (this.runs % CONFIG.interstitialEvery || Date.now() - this.last < CONFIG.minGapSec * 1000) return; this.last = Date.now();
    if (this.kind === 'native') return this.broken ? null : this.n.interstitial().catch(() => {});
    if (this.kind === 'adsense') return new Promise(res => { const t = setTimeout(res, 3000); window.adBreak({ type: 'next', name: 'run-over', beforeAd: () => clearTimeout(t), adBreakDone: () => { clearTimeout(t); res(); } }); });
  }
  banner(show) { if (this.kind === 'native' && !this.broken) (show ? this.n.showBanner() : this.n.hideBanner()).catch(() => {}); }
  privacyOptions() { if (this.kind === 'native') return this.n.privacyOptions().catch(() => {}); }
  get hasPrivacyOptions() { return this.kind === 'native' && !!this.n?.privacyRequired; }
}
