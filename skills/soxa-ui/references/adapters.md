# Select by adapter

These are 1.4.3 starting points. Verify each component against its own public API. For a period selector use stable options such as `[{ value: 'week', text: 'Week' }, { value: 'month', text: 'Month' }]` and a visible or accessible name. Derive the filtered series from the application value.

- Vue and Nuxt use `import { Select } from '@soxa-ui/vue'` and `<Select v-model:value="period" :items="periods" aria_label="Period" />`. Check `@change:value` when tracking a change separately.
- React and Next.js use `Select` from `@soxa-ui/react`, controlled `value` and `onChangeValue={({ newValue }) => setPeriod(newValue)}`. Put interactive state in a client component. Verify one change after remount.
- Angular imports `TSelectComponent` from `@soxa-ui/angular`. Check `provideAttrs()` at bootstrap. Use `<div so-select [items]="periods" [(ngModel)]="period" aria_label="Period"></div>` with FormsModule, or use the existing reactive form.
- Solid uses `Select` from `@soxa-ui/solid` with `value={period()}` and `onChangeValue`. Read signals in JSX and clean up external listeners on unmount.
- Svelte 5 uses `Select` from `@soxa-ui/svelte` with `value={period}` and `onChangeValue={({ newValue }) => (period = newValue)}`. Check bindability in the declarations before using bind syntax.
- Web Components use `import '@soxa-ui/webc/select'` and `<div is="so-select" aria_label="Period"></div>`. Assign arrays as properties after registration and read `event.detail.newValue` on `so:change:value`. Remove listeners when disposing the integration.
