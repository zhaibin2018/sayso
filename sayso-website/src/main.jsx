import { hydrateRoot } from "react-dom/client";
import { Page } from "./App.jsx";
import { initSiteChrome } from "../public/site-chrome.js";

// The home page arrives complete. React only takes over its content, for the scene switch and playback.
hydrateRoot(
  document.getElementById("main-content"),
  <Page {...JSON.parse(document.getElementById("page-data").textContent)} />,
);
initSiteChrome();
