# Consumer skill and MCP delivery

## What exists

On 2026-12-30 the published UI release was 1.4.3. The adapters, core, plugins and setup share that version. The optional CLI 0.0.4 copies editable templates. The independent MCP 0.0.5 serves exact, bundled public documentation over stdio. The [consumer skill](../../skills/soxa-ui/SKILL.md) 0.1.0 and [delivery contract](../../tools/mcp-index/README.md) 1.0.0 are separate candidates in this repository. No application package installs them. Internal development roles stay outside the distribution.

Use [manual installation](../../tools/consumer/install.md) for the skill and the [MCP guide](mcp.md) for protocol details. For the reference Vue app see [installation](1.4.3/vue-installation.md), [bindings](1.4.3/vue-bindings.md) and [theme setup](1.4.3/oren-configuration.md).

## Reproduce

From a checkout with npm dependencies and Playwright Chromium installed, run

```sh
npm run test:ai-docs
npm run check:skill
npm run build:mcp
npm run check:mcp-package
npm run check:mcp-package -- --registry
npm run check:mcp-index
npm run pack:mcp-index
npm run check:skill:consumers
```

Set `SOXA_DOCS_VERSION=1.4.3` in the environment for `npm run check:ai-docs:mcp`. The source smoke reconstructs a Vue app through the SDK. The package checks install a local tarball and a registry package respectively. Both test the executable shim, then start the bundled server with an empty working directory and block fetch and socket connections in the server process. They retain the SDK transcript, hashes and client evidence in the printed directory. Installation needs npm access. Use `npm run check:skill:consumers -- vue nuxt` for the first browser scenario. The full matrix installs published adapters into isolated copies of the install smoke starters and uses their existing Oren initialization.

For a separate registry check, in a fresh directory run `npm init -y` and `npm install --save-exact @soxa-ui/mcp@0.0.5`. Run `npx -y @soxa-ui/mcp@0.0.5` from an MCP client and initialize before sending `tools/list`, `resources/list` and `resources/templates/list`. From the library checkout use `npm run check:mcp-index -- <installed-project>` for exhaustive comparison against those installed JSON exports. For just one release use `npm run export:mcp-index -- 1.4.3 <new-output-directory> <installed-project>`. Omitting the project in these last two commands reads the workspace build.

## Handoff

`npm run check:skill` and `npm run pack:mcp-index` write independent archives with SHA-256 sidecars to `dist/consumer/`. The index pack always installs the pinned **published** MCP with scripts disabled, checks its lock integrity and documentation revision, then validates extracted archives. The following SHA-256 values identify the Windows / Node 26.15.1 artifacts from this run. Verify the digest of the actual transferred archive through a trusted channel.

| File                                                         | SHA-256                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------ |
| `soxa-ui-skill-0.1.0.tgz`                                    | `a6e7be0a8a89267e6edd0ce177d2fcdb55a755bf03269c5c31550ea377442abe` |
| `soxa-contract-1.0.0.tgz`                                    | `1233a581cecde587f51d46f4ed7b4a76ba7a7d9ae9e58f923bf120b8ccba6857` |
| `soxa-ui-1.4.3-99b27bab07e79440981cd37522d4873e5d4229b7.tgz` | `b6a0423dae37da0bfee933a05f86bb272be964b76d215643aab07ae990a29468` |

**Pro.** Extract the contract alone. From its root run `node validate.mjs fixtures/ui/index.json` (OK, four keys), `node validate.mjs fixtures/ui/E_SHA256.json` (exit 1, E_SHA256), then `node validate.mjs <pro-index.json>`. No checkout or npm install is required. The sample Pro data tests classification only. Check ButtonBadge and AreaChart separately. Record a UI release in testedUiVersions only after exercising that exact pair. The [Vue period filter](../../tools/consumer/period/PeriodFilter.vue) provides the UI side of C3. Week selects two values, Month selects three. Consume the computed rows through the application using the verified Pro API. The UI test renders those numbers and never imports Pro.

**Site.** Existing `@soxa-ui/mcp/catalog.json`, `@soxa-ui/mcp/corpora/*` and `@soxa-ui/mcp/package.json` exports remain unchanged. The site can continue using its existing build scripts. To use the new data archive, validate once in staging as described in the contract. Reject unsupported schema, product, release or revision before activation. Match coverage and API provenance with the pinned catalog. The UI reader can load one verified entry in process, for example from an ES module beside the extracted validator

```js
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validate } from './validate.mjs'

const root = process.argv[2]
const index = validate(join(root, 'index.json'))
assert.equal(index.product, 'soxa-ui')
assert.equal(index.libraryVersion, '1.4.3')
assert.equal(index.docsRevision, '99b27bab07e79440981cd37522d4873e5d4229b7')

const entry = index.records.find(
  (row) => row.kind === 'component' && row.framework === 'vue' && row.id === 'select',
)
const { provenance, documentId, value } = JSON.parse(readFileSync(join(root, entry.path)))
assert.equal(provenance.docsRevision, index.docsRevision)
assert.equal(documentId, 'api-vue-select')
console.log(value.api.export)
```

Use the full key from the contract for lookups. A generated API is retrievable as both a component and a document. Examples use a parent document ID. Index shared documents under `all` and include them for specific adapters. Derive installation and styling lists from document topics (`installation`, `theming`, `themes`, `icons`). Keep old revisions immutable. Switch the active pointer only after validation and reader checks. Roll back by restoring the prior pointer. The [test reader](../../tools/mcp-index/check.mjs) compares complete reconstructed chunk contents with disk payloads and keeps the previous Select readable after rejecting corruption. Production HTTP, authorization, catalog activation and quotas belong to the site.

## Verification record

The installed MCP archive SHA-256 was `ea1719a35700d70e3e32e443140f9209735925cd53b7cad3574928ab8419b429`. The published UI revision was `ae912839bd164001507451e81e2dbd98db304e0e`. The reference setup API SHA-256 was `043aea0b8aec17ef2fc533e40c1073e4674cf2d97897d078490565b01f7f5031`. The local build stamps its own Git HEAD. It verified published setup tarballs and API digests for all seven releases. It was checked separately from the npm documentation revision `99b27bab07e79440981cd37522d4873e5d4229b7`.

| UI    | Verified public keys per build |
| ----- | -----------------------------: |
| 0.3.0 |                            912 |
| 0.4.1 |                            979 |
| 0.4.2 |                            979 |
| 0.6.0 |                            857 |
| 1.0.0 |                            991 |
| 1.4.2 |                           1053 |
| 1.4.3 |                           1055 |

The 1.4.3 index contains 529 documents, 518 component keys and eight examples. All six adapters expose generated API. Vue guides are sample coverage. Other adapter guides and contributor guides are pending. Discovery found nine tools, `soxa://versions` and the paged document resource template. On UI 1.4.3 the Vue Select filter returned only `api-vue-select`. SDK reads also verified the distinct `vue-list-pointer/list-pointer` ListBox example and the `vue-bindings/recipes` form.

**Browser checks.** Windows x64, Node 26.15.1, Playwright 1.64.1, Chromium 156.0.8078.4. The registry install smoke (`npm run check:install -- --registry-workspace vue nuxt react next angular solid svelte webc`) passed all eight. The additional period matrix checked builds, application type commands, Tab, arrows, Enter, Escape, reopening, remount with one change per selection and DatePicker in both 1024px LTR and 360px RTL. Browser observations cover visible behavior. They cannot establish heap reclamation.

| Adapter                         | Verified output                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Vue 3.5.48 and Nuxt 4.7.1       | Passed. Model and change event, computed rows, Nuxt initial HTML and interactive value after hydration |
| React 19.3.1 and Next.js 16.5.3 | Passed. Controlled value, remount, client boundary and Next initial HTML                               |
| Angular 22.3.4                  | Passed. Standalone imports, provideAttrs, FormsModule, ngModel and change count                        |
| Solid 1.9.21                    | Passed. Signal updates and conditional disposal/remount                                                |
| Svelte 5.63.1                   | Passed. Value prop, change callback and reopening                                                      |
| Web Components                  | Passed. Plain JS entry with Vite 8.4.6, element registration, properties and DOM event detail          |

**Skill decisions.** A fresh Codex CLI 0.180.0-alpha.5.1 profile on Windows 10.0.26300 discovered the extracted workspace skill via `skills/list`. Other clients are unverified. A separate routing evaluation selected the skill for Angular installation, Svelte component choice, React keyboard debugging, Nuxt upgrade, Web Components import repair and only the UI part of a mixed Solid request. It skipped descriptor generation, arbitrary CSS and a Pro-only license question. This was an agent classification exercise, separate from automatic client discovery.

Two independent agents received the same task of adding a Week/Month Vue Select, preserving Oren and verifying keyboard selection offline. Both built with Vite 8.4.6 and passed Chromium 159 keyboard checks, including Escape preserving Month and returning to Week. Neither fixture had a typecheck script. Without an icon pack both used the verified arrow-icon slot. The separate typed matrix used Material 0.3.6 and Oren 0.8.7.

- **C1 with MCP.** Expected an exact recipe and API. Actual calls included list_versions, get_component (seven chunks), list_documents, list_examples, get_installation, styling_guide, get_document and get_example. A lookup by example ID alone failed. The parent-scoped lookup succeeded. The skill now spells out both fields.
- **Without MCP.** Expected installed evidence. The agent ran the packaged resolver, inspected the lock, Vue declarations, Oren setup and setup API schema 1. No MCP calls.
- **C4.** A separate request for 1.4.1 returned no catalog match and get_component rejected that version. No substituted build or browser test. The synthetic Pro fixture cannot establish release compatibility.
- **C7.** All six negative fixtures were rejected. A changed payload failed SHA-256 validation before replacing the active test reader.

Before release the owner selects a distribution channel, the initial client matrix, the schema migration policy and the site activation date. No cloud or Pro runtime acceptance is claimed.
