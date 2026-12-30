---
name: soxa-ui
description: Install, choose, integrate, upgrade or debug public Soxa UI (@soxa-ui/*) components in consumer apps, including imports, themes, keyboard behavior and accessibility. Exclude library internals, unrelated CSS and Pro-only work.
---

# Soxa UI in applications

1. Locate the target app, its package manager and lock, its rendering mode and actual adapter. Map Nuxt to Vue and Next.js to React. Resolve from the app that imports the component. A manifest range or a sibling workspace's version cannot identify its installation. See [installation](references/install.md) for a new app, duplicate installs or upgrades.
2. Inspect nearby components, global initialization, CSS and [theme](references/theme.md). Preserve their setup and installed versions unless the task calls for a change.
3. Discover configured documentation tools by their actual names. Start with `list_versions`. Match the exact UI version, then read the component API for `consumer` and the specific adapter. Follow [lookup and diagnostics](references/lookup.md) for chunking, guide discovery or missing coverage. Without a matching server use the installed public declarations, README and `@soxa-ui/setup/api.json`. Never silently substitute a version or adapter.
4. Verify imports, model, event payloads, slot parameters and defaults in that adapter. Use [adapter notes](references/adapters.md) for binding and lifecycle details. Choose props or an external `ctrl`. For collection data choose one of `items`, `engine` or declarative children. Let the component handle focus and keyboard interaction.
5. For mixed UI and Pro tasks, own the UI component only. Share application state such as the selected period with the Pro integration once. Check the exact UI/Pro pair against tested versions when available. Leave an unlisted pair explicitly unverified. Keep credentials and app source out of documentation requests.
6. Run the app's applicable type checks and build. Exercise the visible name, Tab, selection, Escape, model value and reopening in a browser. Where relevant check narrow RTL, repeated mounts and server HTML before hydration. Report changed files, exact packages, source IDs or declaration paths, checks and remaining gaps.
