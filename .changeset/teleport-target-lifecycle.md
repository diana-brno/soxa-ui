---
'@soxa-ui/plugins': patch
'@soxa-ui/angular': patch
'@soxa-ui/react': minor
'@soxa-ui/solid': minor
'@soxa-ui/svelte': minor
---

Teleport follows late insertion, removal and replacement of target containers without a selector change or parent render. Angular releases the hidden host's DOM bindings when the target disappears.

In React, Solid and Svelte, a missing or invalid target now unmounts portal content. Returning to a valid target creates a fresh panel. To preserve drafts across gaps, keep state outside the panel or replace the container in one DOM operation. Moving directly between available targets preserves the mounted content.
