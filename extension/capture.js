// Runs inside the chess.com review page. Copies the review message as the page reads it, and changes nothing.
if (/\/analysis\/game\/\w+\/\d+\/review$/.test(location.pathname)) {
  const own = Object.getOwnPropertyDescriptor(MessageEvent.prototype, 'data'), seen = new WeakSet();
  Object.defineProperty(MessageEvent.prototype, 'data', {
    configurable: true, enumerable: own.enumerable,
    get() {
      const v = own.get.call(this);
      try {
        if (v instanceof ArrayBuffer && !seen.has(this) && /game-review/.test(this.target.url)) {
          seen.add(this); const kind = new Uint8Array(v)[0];
          if (kind === 18) pack(v); else if (kind === 26) window.postMessage({ knightlineFailed: true }, location.origin);
        }
      } catch (e) {}
      return v;
    },
  });
  const pack = async v => {
    const z = new Uint8Array(await new Response(new Blob([v]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let s = ''; for (const x of z) s += String.fromCharCode(x);
    window.postMessage({ knightlineReview: btoa(s) }, location.origin);
  };
}
