/**
 * ============================================================================
 * GAS BRIDGE SHIM (google.script.run -> Cloudflare Worker RPC -> GAS doPost)
 * Memungkinkan 4 aplikasi HTML asli Puskesmas Mensiku berjalan 100% Native
 * di dalam Sidebar SIMPEG tanpa membuka tab baru, tanpa login Google ulang,
 * dan tetap terhubung real-time ke Google Sheets & Google Drive asli!
 * ============================================================================
 */
(function () {
  var scriptEl = document.currentScript;
  var appKey = (scriptEl && scriptEl.getAttribute("data-gas-app")) || "";

  function getApiBase() {
    try {
      if (window.parent && window.parent.APP_CONFIG && window.parent.APP_CONFIG.API_BASE_URL) {
        return window.parent.APP_CONFIG.API_BASE_URL;
      }
    } catch (e) {}
    if (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) {
      return window.APP_CONFIG.API_BASE_URL;
    }
    return "https://simpeg-presensi-mensiku-api.bujangyoha.workers.dev";
  }

  function getToken() {
    var key = "simpeg_presensi_token_v1";
    try {
      if (window.parent && window.parent.APP_CONFIG && window.parent.APP_CONFIG.TOKEN_KEY) {
        key = window.parent.APP_CONFIG.TOKEN_KEY;
      }
    } catch (e) {}
    try {
      return localStorage.getItem(key) || "";
    } catch (e) {
      return "";
    }
  }

  function notifyParent(type, payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(Object.assign({ type: type, appKey: appKey }, payload || {}), "*");
      }
    } catch (e) {}
  }

  async function invokeGasRpc(fnName, args) {
    var token = getToken();
    if (!token) {
      throw new Error("Sesi login SIMPEG tidak ditemukan. Silakan login ulang di SIMPEG Mensiku.");
    }
    var resp = await fetch(getApiBase() + "/api/gas-rpc/" + encodeURIComponent(appKey), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({ fn: fnName, args: Array.prototype.slice.call(args || []) }),
    });

    var data;
    try {
      data = await resp.json();
    } catch (e) {
      throw new Error("Respon server tidak valid (HTTP " + resp.status + ")");
    }

    if (!data || !data.success) {
      if (data && (data.needsGasUpdate || data.needsGasConfig)) {
        notifyParent("GAS_NEEDS_UPDATE", {
          message: data.message || "GAS Web App perlu dipasang fungsi doPost(e).",
        });
      }
      throw new Error((data && data.message) || "Gagal memanggil fungsi GAS " + fnName);
    }

    notifyParent("GAS_BRIDGE_OK", {});
    return data.result;
  }

  function createRunner(state) {
    var st = Object.assign({ success: null, failure: null, userObject: undefined }, state || {});
    return new Proxy(
      {},
      {
        get: function (_target, prop) {
          if (prop === "withSuccessHandler") {
            return function (fn) {
              return createRunner(Object.assign({}, st, { success: fn }));
            };
          }
          if (prop === "withFailureHandler") {
            return function (fn) {
              return createRunner(Object.assign({}, st, { failure: fn }));
            };
          }
          if (prop === "withUserObject") {
            return function (obj) {
              return createRunner(Object.assign({}, st, { userObject: obj }));
            };
          }
          if (typeof prop === "symbol" || prop === "then") return undefined;

          return function () {
            var callArgs = Array.prototype.slice.call(arguments);
            invokeGasRpc(String(prop), callArgs)
              .then(function (result) {
                if (typeof st.success === "function") {
                  if (st.userObject !== undefined) st.success(result, st.userObject);
                  else st.success(result);
                }
              })
              .catch(function (err) {
                if (typeof st.failure === "function") {
                  if (st.userObject !== undefined) st.failure(err, st.userObject);
                  else st.failure(err);
                } else {
                  console.error("[GAS Bridge Error]", prop, err);
                }
              });
          };
        },
      }
    );
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner();
  window.google.script.host = window.google.script.host || {
    close: function () {},
    setHeight: function () {},
    setWidth: function () {},
  };
})();
