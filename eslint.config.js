const browserGlobals = Object.fromEntries([
  "window",
  "document",
  "Image",
  "IntersectionObserver",
  "fetch",
  "AbortSignal",
  "URL",
  "URLSearchParams",
  "console",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "navigator",
  "requestAnimationFrame",
  "cancelAnimationFrame",
].map((name) => [name, "readonly"]));

const nodeGlobals = Object.fromEntries([
  "process",
  "Buffer",
  "__dirname",
  "__filename",
].map((name) => [name, "readonly"]));

export default [
  {
    ignores: ["dist/**", "node_modules/**", "coverage/**"],
  },
  {
    files: ["src/**/*.{js,jsx}", "scripts/**/*.mjs", "tests/**/*.js", "vite.config.js", "eslint.config.js", "stylelint.config.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: { ...browserGlobals, ...nodeGlobals },
    },
    rules: {
      "no-undef": "error",
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "no-constant-condition": ["error", { checkLoops: false }],
      "no-unused-vars": ["warn", { args: "none", varsIgnorePattern: "^[A-Z_]" }],
    },
  },
];
