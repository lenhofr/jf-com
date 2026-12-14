import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import App from "./App.tsx";

/**
 * Build-time counterpart of main.tsx: renders one route to the HTML that goes
 * inside #root. Only vite-plugins/prerender-meta.ts loads this; it never ships
 * to the browser.
 */
export function render(route: string): string {
  return renderToString(
    <StaticRouter location={route}>
      <App />
    </StaticRouter>,
  );
}
