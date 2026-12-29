---
'@soxa-ui/setup': patch
'@soxa-ui/angular': patch
---

Add `TInputPort.reset` to clear stored input values when restoring descriptor defaults. Angular Forms now applies the initial `ngModel` value without a spurious `valueChange`, resets each value once per command, and preserves nested writes in order.
