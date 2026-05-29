/* Runs in the page's own JS context so it can override fetch/XHR */

(function () {
  'use strict';

  const FRIEND_ALL_RE = /https:\/\/api\.getslowly\.com\/friend\/(\d+)\/all/;

  /* ---- Intercept fetch ---- */
  const _fetch = window.fetch.bind(window);
  window.fetch = async function (...args) {
    const response = await _fetch(...args);

    try {
      const url = typeof args[0] === 'string' ? args[0] : args[0]?.url ?? '';
      if (FRIEND_ALL_RE.test(url)) {
        const clone = response.clone();
        clone.json().then((data) => {
          window.dispatchEvent(new CustomEvent('sai:friend-data', {
            detail: { url, data },
          }));
        }).catch(() => {});
      }
    } catch (_) {}

    return response;
  };

  /* ---- Intercept XMLHttpRequest (fallback) ---- */
  const _open = XMLHttpRequest.prototype.open;
  const _send = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._sai_url = url;
    return _open.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    if (this._sai_url && FRIEND_ALL_RE.test(this._sai_url)) {
      const url = this._sai_url;
      this.addEventListener('load', function () {
        try {
          const data = JSON.parse(this.responseText);
          window.dispatchEvent(new CustomEvent('sai:friend-data', {
            detail: { url, data },
          }));
        } catch (_) {}
      });
    }
    return _send.apply(this, args);
  };
})();
