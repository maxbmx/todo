import { mount } from "svelte";
import "./ui/styles.css";
import App from "./ui/App.svelte";

export default mount(App, { target: document.getElementById("app")! });

// Wersja webowa (np. na ekranie początkowym iPhone'a): praca offline przez service worker.
if (import.meta.env.PROD && !("__TAURI_INTERNALS__" in window) && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("./sw.js");
}
