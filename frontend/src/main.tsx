import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";

const root = document.getElementById("root")!;

const app = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);

// The build renders each route's HTML into #root and records which route it is
// in data-route (see vite-plugins/prerender-meta.ts).
const currentRoute = window.location.pathname.replace(/\/+$/, "") || "/";

if (root.dataset.route === currentRoute) {
  hydrateRoot(root, app);
} else {
  // Either `npm run dev`, where #root is empty, or an unknown URL, where
  // CloudFront falls back to the homepage's file. Hydrating the homepage's HTML
  // as another page would break, so start clean.
  root.replaceChildren();
  delete root.dataset.route;
  createRoot(root).render(app);
}
