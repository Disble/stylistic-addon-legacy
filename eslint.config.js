import tseslint from "typescript-eslint";
// dharness:eslint-import begin — rewritten by `dharness sync`; edits here are lost.
import dharnessPlugin from "dharness-eslint-plugin";
import dharnessLayer from "./.dharness/eslint.config.mjs";
// dharness:eslint-import end

export default [
  // dharness:eslint-layer begin — rewritten by `dharness sync`; edits here are lost.
  ...dharnessLayer({ plugin: dharnessPlugin }),
  // dharness:eslint-layer end
  { ignores: ["dist/**", ".build/**", "node_modules/**"] },
  ...tseslint.configs.recommended,
];
