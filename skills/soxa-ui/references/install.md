# Resolve before installing

From the target workspace, use its package manager to inspect installed paths and duplicates (for npm, `npm ls @soxa-ui/vue @soxa-ui/setup @soxa-ui/core --all`). With Node resolution, run `node /path/to/soxa-ui/scripts/resolve.mjs . vue` from that app. Substitute the actual adapter. Use the project's resolver for aliases, virtual modules or Plug'n'Play. Compare the resolved paths with the lock and the app's imports.

For new projects choose a supported exact release and check framework peers. For example, an empty Vue 3.5 Vite app using Oren can reproduce the 1.4.3 guide with

```sh
npm install --save-exact @soxa-ui/vue@1.4.3 @soxa-ui/setup@1.4.3 @soxa-ui/core@1.4.3 @soxa-ui/plugins@1.4.3 @soxa-ui/theme-base@0.8.6 @soxa-ui/theme-oren@0.8.7 @soxa-ui/icons-material@0.3.6
```

Keep the adapter, setup, plugins and core on one release. Inspect theme and icon peer ranges separately. For an upgrade, identify mismatches and affected imports before changing the lock. Read the exact release notes and compare the old and new public API. The optional CLI copies templates. The MCP supplies documentation. Each has its own version and neither is needed at runtime.
