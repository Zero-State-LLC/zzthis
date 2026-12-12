import js from "@eslint/js";
import tseslint from "typescript-eslint";
import astro from "eslint-plugin-astro";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";

// Workspace dependency direction (docs/architecture/adr/0001). Each entry is
// a regex on the import specifier.
const ADR = "docs/architecture/adr/0001-workspace-dependency-direction.md";
const zzCoreInternals = {
  regex: "(^|/)packages/zz-core/src/",
  message: `Import @zzthis/zz-core, not its files (${ADR}).`,
};

function boundary(files, patterns) {
  return {
    files,
    rules: { "no-restricted-imports": ["error", { patterns }] },
  };
}

export default defineConfig([
  globalIgnores([
    "**/dist/",
    "**/node_modules/",
    "**/.astro/",
    "**/coverage/",
    "**/.wrangler/",
    "public/",
    "workers/api/src/generated/",
    "packages/zz-core/src/generated/",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      complexity: ["error", 21],
      "max-lines": ["error", 499],
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "error",
    },
  },
  boundary(
    ["src/**", "tests/**"],
    [
      {
        regex: "(^|/)(apps|workers)/",
        message: `The site does not import the web client or the Worker (${ADR}).`,
      },
      zzCoreInternals,
    ],
  ),
  boundary(
    ["apps/web/**"],
    [
      {
        regex: "(^|/)workers/(?!api/src/generated/)",
        message: `The web client imports only the Worker's generated contract types (${ADR}).`,
      },
      zzCoreInternals,
    ],
  ),
  boundary(
    ["workers/api/**"],
    [
      {
        regex: "(^|/)apps/",
        message: `The Worker does not import the web client (${ADR}).`,
      },
      zzCoreInternals,
    ],
  ),
  boundary(
    ["packages/zz-core/**"],
    [
      {
        regex: "(^|/)(apps|workers)/",
        message: `zz-core is a leaf: it imports no app or Worker code (${ADR}).`,
      },
    ],
  ),
]);
