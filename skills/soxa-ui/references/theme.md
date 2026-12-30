# Preserve the app's theme

Look for existing `useTheme`, `useIcons`, global styles and local overrides. Keep headless projects headless unless styling is requested. In a new Oren 0.8.7 Vue/Vite app on UI 1.4.3, initialize once before mount

```ts
import { useIcons, useTheme } from '@soxa-ui/setup'
import * as material from '@soxa-ui/icons-material'
import oren from '@soxa-ui/theme-oren/setup'
import '@soxa-ui/theme-oren'

useIcons(material)
useTheme(oren)
```

For SSR initialize once per runtime, outside request handlers. Keep the theme's declarations in the TypeScript program for variant augmentation. In Nuxt use the app CSS list, in Angular use global styles and in Next.js follow the existing layout and provider boundary. Check the stylesheet, icon registration and styles of portaled panels before adding overrides.

When Oren reports a missing `arrowDown`, check the registered pack. Offline, Vue Select 1.4.3 also supports the `#arrow-icon` slot for an existing decorative icon. Keep it hidden from assistive technology and verify the component's accessible name.
