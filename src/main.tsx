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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
