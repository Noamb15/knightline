// Passes a caught review from the chess.com page to the extension.
const send = m => { try { chrome.runtime.sendMessage(m).catch(() => {}) } catch (e) {} };
addEventListener('message', e => {
  if (e.source !== window || !e.data) return;
  if (typeof e.data.knightlineReview === 'string') send({ type: 'review', data: e.data.knightlineReview });
  else if (e.data.knightlineFailed) send({ type: 'failed', error: 'no review' });
});
// Games without a public review are sent to the plain analysis page.
let away = 0;
const watch = setInterval(() => {
  away = document.readyState === 'complete' && !/\/review$/.test(location.pathname) ? away + 1 : 0;
  if (away === 8) { clearInterval(watch); send({ type: 'failed', error: 'no review' }) }
}, 500);
