/**
 * Client HTTP Terpadu untuk Cloudflare Workers API (SIMPEG + Presensi)
 * Menggantikan seluruh panggilan google.script.run.* dengan fetch() + JWT Bearer Token.
 */
window.ApiClient = (function () {
  function getBaseUrl() {
    return (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || "http://127.0.0.1:8787";
  }

  function getToken() {
    try {
      return localStorage.getItem((window.APP_CONFIG && window.APP_CONFIG.TOKEN_KEY) || "simpeg_presensi_token_v1") || "";
    } catch (e) {
      return "";
    }
  }

  function setToken(token) {
    try {
      var key = (window.APP_CONFIG && window.APP_CONFIG.TOKEN_KEY) || "simpeg_presensi_token_v1";
      if (token) localStorage.setItem(key, token);
      else localStorage.removeItem(key);
    } catch (e) {}
  }

  async function request(path, options) {
    var opts = options || {};
    var method = opts.method || "GET";
    var headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    var token = getToken();
    if (token && !opts.noAuth) {
      headers["Authorization"] = "Bearer " + token;
    }

    var url = getBaseUrl() + path;
    var fetchOpts = { method: method, headers: headers };
    if (opts.body !== undefined) {
      fetchOpts.body = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body);
    }

    var resp;
    try {
      resp = await fetch(url, fetchOpts);
    } catch (netErr) {
      throw new Error("Tidak dapat terhubung ke server Cloudflare API (" + getBaseUrl() + "). Periksa koneksi internet atau konfigurasi config.js.");
    }

    var data;
    try {
      data = await resp.json();
    } catch (e) {
      data = { success: false, message: "Respon server tidak valid (HTTP " + resp.status + ")" };
    }

    if (resp.status === 401 && !opts.noAuth) {
      setToken("");
      if (typeof window.handleUnauthorizedSession === "function") {
        window.handleUnauthorizedSession(data.message || "Sesi login telah berakhir.");
      }
    }

    if (!resp.ok && data && data.success === undefined) {
      data.success = false;
    }
    return data;
  }

  return {
    getBaseUrl: getBaseUrl,
    getToken: getToken,
    setToken: setToken,
    get: function (path, opts) {
      return request(path, Object.assign({ method: "GET" }, opts));
    },
    post: function (path, body, opts) {
      return request(path, Object.assign({ method: "POST", body: body }, opts));
    },
    put: function (path, body, opts) {
      return request(path, Object.assign({ method: "PUT", body: body }, opts));
    },
    del: function (path, opts) {
      return request(path, Object.assign({ method: "DELETE" }, opts));
    }
  };
})();
