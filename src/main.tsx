import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import "./visual-refresh.css";
import "./modules-refresh.css";
import "./color-atmosphere.css";
import "./mobile-input-zoom.css";
import "./typography-refresh.css";
import "./whole-app-refresh.css";
import "./editorial-refresh.css";
import "./button-feedback.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Ask the service worker to check for a new deployment at app launch and resume.
// This is especially important for iOS home-screen PWAs, which can keep a tab alive.
if ("serviceWorker" in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadStarted = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloadStarted) return;
    reloadStarted = true;
    window.location.reload();
  });
  const checkForAppUpdate = () => {
    if (document.visibilityState !== "visible") return;
    void navigator.serviceWorker.getRegistration()
      .then(registration => registration?.update())
      .catch(() => {});
  };
  checkForAppUpdate();
  window.addEventListener("focus", checkForAppUpdate);
  document.addEventListener("visibilitychange", checkForAppUpdate);
}
