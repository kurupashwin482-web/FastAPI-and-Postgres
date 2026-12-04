/* Runtime API configuration for ScholarFlow Frontend */
(function (global) {
  const isLocalHost =
    global.location.hostname === "localhost" ||
    global.location.hostname === "127.0.0.1" ||
    global.location.protocol === "file:";

  // Production FastAPI backend URL. Local development remains on localhost.
  const PRODUCTION_API_URL = "https://student-management-api-c0lg.onrender.com";
  const LOCAL_API_URL = "http://localhost:8000";

  const STORAGE_KEY = "scholarflow_api_base_url";

  function normalizeUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function isLocalApiUrl(url) {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizeUrl(url));
  }

  function getDefaultApiUrl() {
    return isLocalHost ? LOCAL_API_URL : PRODUCTION_API_URL;
  }

  function getApiBaseUrl() {
    const params = new URLSearchParams(global.location.search);
    const fromQuery = params.get("api");
    if (fromQuery && (isLocalHost || !isLocalApiUrl(fromQuery))) {
      const cleaned = normalizeUrl(fromQuery);
      global.localStorage.setItem(STORAGE_KEY, cleaned);
      return cleaned;
    }
    const stored = global.localStorage.getItem(STORAGE_KEY);
    if (stored && (isLocalHost || !isLocalApiUrl(stored))) {
      return normalizeUrl(stored);
    }
    if (stored && !isLocalHost) {
      global.localStorage.removeItem(STORAGE_KEY);
    }
    return getDefaultApiUrl();
  }

  function setApiBaseUrl(url) {
    const cleaned = normalizeUrl(url);
    if (cleaned) {
      global.localStorage.setItem(STORAGE_KEY, cleaned);
    }
    return cleaned || getDefaultApiUrl();
  }

  function resetApiBaseUrl() {
    global.localStorage.removeItem(STORAGE_KEY);
    return getDefaultApiUrl();
  }

  global.APP_CONFIG = {
    getApiBaseUrl,
    setApiBaseUrl,
    resetApiBaseUrl,
    getDefaultApiUrl,
    PRODUCTION_API_URL,
    LOCAL_API_URL,
  };
})(window);
