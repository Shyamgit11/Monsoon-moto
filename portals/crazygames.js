// CrazyGames build only: saves through their Data Module and reports when play starts and stops.
// If the SDK is missing or switched off (any other website), the game falls back to browser storage.
try {
  const sdk = window.CrazyGames.SDK;
  await sdk.init();
  if (sdk.environment !== 'disabled') {
    const safe = f => { try { f(); } catch (e) { console.warn('CrazyGames SDK:', e?.message || e); } };
    window.gamePortal = { storage: sdk.data, playing: on => safe(() => (on ? sdk.game.gameplayStart() : sdk.game.gameplayStop())) };
  }
} catch (e) { console.warn('CrazyGames SDK unavailable:', e?.message || e); }
await import('./main.js');
