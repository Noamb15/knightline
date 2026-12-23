// Lets the Knightline page ask for a review.
document.documentElement.dataset.reviews = '1';
addEventListener('message', async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.knightline !== 'get') return;
  const { kind, id, ask } = e.data;
  let r; try { r = await chrome.runtime.sendMessage({ type: 'get', kind: String(kind), id: String(id) }) } catch (x) { r = { error: 'Reload this page' } }
  window.postMessage({ knightline: 'got', ask, ...r }, location.origin);
});
