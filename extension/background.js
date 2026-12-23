// Opens the review page of one game in a background tab, waits for the review, then closes that tab.
const jobs = new Map(); // tab id -> finish(result)
const KINDS = ['live', 'daily', 'computer', 'coach'];

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m.type === 'get') {
    if (!sender.url?.startsWith('https://noamb15.github.io/knightline/') || !KINDS.includes(m.kind) || !/^\d+$/.test(m.id)) { reply({ error: 'bad request' }); return }
    chrome.tabs.create({ url: `https://www.chess.com/analysis/game/${m.kind}/${m.id}/review`, active: false }).then(tab => {
      const finish = result => {
        if (!jobs.delete(tab.id)) return;
        clearTimeout(timer); chrome.tabs.remove(tab.id).catch(() => {}); reply(result);
      };
      const timer = setTimeout(() => finish({ error: 'timeout' }), 45000);
      jobs.set(tab.id, finish);
    }, e => reply({ error: e.message }));
    return true; // the answer comes later
  }
  // Pages the user opened on their own have no job, so nothing happens there.
  if (m.type === 'review' || m.type === 'failed') jobs.get(sender.tab?.id)?.(m.type === 'review' ? { data: m.data } : { error: m.error });
});
chrome.tabs.onRemoved.addListener(id => jobs.get(id)?.({ error: 'closed' }));
