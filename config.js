/**
 * Konfigurasi Endpoint API Cloudflare Worker (LIVE)
 * Terhubung langsung ke Cloudflare Workers + D1 UPTD Puskesmas Mensiku.
 */
window.APP_CONFIG = (function () {
  var PRODUCTION_API_URL = "https://simpeg-presensi-mensiku-api.bujangyoha.workers.dev";

  // Izinkan override sementara via localStorage jika ingin uji coba wrangler dev lokal
  var customOverride = "";
  try {
    customOverride = localStorage.getItem("simpeg_mensiku_api_url_override") || "";
  } catch (e) {}

  return {
    API_BASE_URL: (customOverride || PRODUCTION_API_URL).replace(/\/+$/, ""),
    TOKEN_KEY: "simpeg_presensi_token_v1",
    SESSION_KEY: "simpeg_mensiku_session_v1",
    BRAND_LABEL: "BYOH TM",
    BRAND_URL: "https://byohtm.net"
  };
})();
