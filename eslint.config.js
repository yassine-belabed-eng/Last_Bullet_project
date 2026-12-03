// Configuration ESLint (flat config) du serveur et du frontend.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  { ignores: ["node_modules", "client/dist", "client/node_modules", "coverage"] },

  // Serveur Node (ESM)
  {
    files: ["**/*.js", "**/*.mjs"],
    ignores: ["client/**"],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: globals.node },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_|^next$", varsIgnorePattern: "^_" }],
    },
  },

  // Frontend React + TypeScript
  {
    files: ["client/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },

  // Tests du frontend : pas de Fast Refresh
  {
    files: ["client/**/*.test.{ts,tsx}", "client/src/test/**"],
    rules: { "react-refresh/only-export-components": "off" },
  },

  // Désactive les règles de mise en forme (gérées par Prettier)
  prettier,
);
