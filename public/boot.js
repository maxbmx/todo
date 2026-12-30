// Gdy aplikacja nie wystartuje, pokaż przyczynę zamiast pustej strony.
(function () {
  function show(msg) {
    var el = document.getElementById("boot-error");
    if (!el) {
      el = document.createElement("pre");
      el.id = "boot-error";
      el.style.cssText = "white-space:pre-wrap;padding:24px;font:14px -apple-system,system-ui;color:#ff3b30";
      document.body.appendChild(el);
    }
    el.textContent = "Todo nie uruchomiło się:\n" + msg;
  }
  // Obcy plik (dodatek w przeglądarce, skrypt doklejony po drodze) nie należy do aplikacji, więc jego brak nie jest awarią.
  function own(address) {
    try { return new URL(address, location.href).host === location.host; } catch (_) { return true; }
  }
  window.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t !== window && (t.src || t.href)) {
      if (own(t.src || t.href)) show("nie wczytano pliku: " + (t.src || t.href));
      return;
    }
    if (!window.__appStarted) show(e.message + (e.filename ? "\n" + e.filename + ":" + e.lineno : ""));
  }, true);
  window.addEventListener("unhandledrejection", function (e) {
    if (!window.__appStarted) show(String((e.reason && (e.reason.stack || e.reason)) || "nieznany błąd"));
  });
  setTimeout(function () {
    if (!window.__appStarted) show("brak startu po 10 s (skrypt się nie wczytał?)");
  }, 10000);
})();
