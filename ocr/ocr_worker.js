// Same-Origin Intranet OCR Worker Wrapper (Zero External CDN, Pure .js/.json Assets)
(function () {
  const origFetch = self.fetch.bind(self);
  self.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const m = url.match(/\/__local_lang__\/([a-z0-9_]+)\.traineddata(?:\.gz)?(?:\?.*)?$/i);
    if (m) {
      const langCode = m[1];
      const jsonUrl = new URL('./lang_' + langCode + '.json', self.location.href).href;
      const resp = await origFetch(jsonUrl);
      if (!resp.ok) {
        throw new Error('Failed to load local OCR language pack: ' + langCode + ' (' + resp.status + ')');
      }
      const payload = await resp.json();
      const binStr = self.atob(payload.b64);
      const len = binStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      return new Response(bytes.buffer, {
        status: 200,
        headers: { 'Content-Type': 'application/octet-stream' }
      });
    }
    return origFetch(input, init);
  };
  importScripts(new URL('./worker.min.js', self.location.href).href);
})();
