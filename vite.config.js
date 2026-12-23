import { defineConfig } from "vite";

export default defineConfig({
  // Evita depender de un identificador React global en cualquier archivo JSX.
  esbuild: {
    jsx: "automatic",
  },
  base: process.env.GITHUB_ACTIONS ? "/GameStation/" : "/",
});
