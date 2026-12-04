/* Runtime API configuration for ScholarFlow Frontend */
(function (global) {
  const isLocalHost =
    global.location.hostname === "localhost" ||
    global.location.hostname === "127.0.0.1" ||
    global.location.protocol === "file:";

  // Production FastAPI backend URL (updated after cloud deployment)
  const PRODUCTION_API_URL = "http://localhost:8000";
  const LOCAL_API_URL = "http://localhost:8000";

  const STORAGE_KEY = "scholarflow_api_base_url";

  function normalizeUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function getDefaultApiUrl() {
    return isLocalHost ? LOCAL_API_URL : PRODUCTION_API_URL;
  }

  function getApiBaseUrl() {
    const params = new URLSearchParams(global.location.search);
    const fromQuery = params.get("api");
    if (fromQuery) {
      const cleaned = normalizeUrl(fromQuery);
      global.localStorage.setItem(STORAGE_KEY, cleaned);
      return cleaned;
    }
    const stored = global.localStorage.getItem(STORAGE_KEY);
    return normalizeUrl(stored) || getDefaultApiUrl();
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
