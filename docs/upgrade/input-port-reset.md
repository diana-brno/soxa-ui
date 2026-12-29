# Explicit input reset on TInputPort

## Who is affected

Applications and custom framework adapters using `@soxa-ui/setup` and
`@soxa-ui/angular` Forms. Existing component props, events, slots, authoring
layers, and `TInputPort.full` / `TInputPort.delta` calls continue to work
without changes.

## Before

`TInputPort` only exposed `full(props)` and `delta(changes)`, where an
`undefined` delta entry on an input that was never previously set is ignored.
`@soxa-ui/angular` bypassed `TInputPort` in `resetInputs` by calling
`line.reset` directly through `binding.lines`, leaving `TInputPort` input memory
stale and causing Angular `form.reset()` to reset the value setter twice when
paired with `syncInputs`.

## After

- `TInputPort` adds an additive `reset(names: readonly string[]): void` method
  that resets each named writable line to its descriptor default and clears its
  stored input value in the same step.
- `@soxa-ui/angular` delegates `resetInputs(names)` to
  `binding.inputs.reset(names)` and routes `null` / `undefined` form writes
  through `resetInputs` alone without repeating `value: undefined` in
  `syncInputs`.

## Verification

In an Angular reactive form, call `control.setValue('saved')` followed by
`form.reset()` and verify the underlying controller `value` setter is called
once with the descriptor default, and that a subsequent `syncInputs({ value: undefined })`
does not trigger a duplicate reset.
