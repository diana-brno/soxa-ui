---
'@soxa-ui/setup': patch
'@soxa-ui/angular': patch
---

Add `TInputPort.reset` so explicit input resets clear stored input memory, and route Angular form resets through `resetInputs` once per command without duplicating writes through `syncInputs`.
