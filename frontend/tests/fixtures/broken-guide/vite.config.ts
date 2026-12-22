import path from "node:path";
import { mergeConfig, type UserConfig } from "vite";
import base from "../../../vite.config";

/**
 * The site's Vite config with src/pages/Guide.tsx swapped for a broken copy,
 * so tests/guides.test.mjs can check that the prerender step fails the build.
 * BROKEN_GUIDE picks the copy: "title" (wrong H1) or "faq" (no FAQ questions).
 */
const broken = process.env.BROKEN_GUIDE === "faq" ? "NoFaqGuide.tsx" : "WrongTitleGuide.tsx";

export default mergeConfig(base({ mode: "production", command: "build" }) as UserConfig, {
  resolve: {
    alias: [{ find: /^\.\/pages\/Guide$/, replacement: path.resolve(__dirname, broken) }],
  },
});
