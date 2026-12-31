---
'@soxa-ui/plugins': patch
'@soxa-ui/angular': patch
'@soxa-ui/react': patch
'@soxa-ui/solid': patch
'@soxa-ui/svelte': patch
---

Teleport now follows late insertion, removal and replacement of target containers without requiring a selector change or a parent render. Detached panels release their DOM bindings until the target returns.
