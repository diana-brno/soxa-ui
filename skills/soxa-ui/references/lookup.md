# Retrieve the smallest exact contract

Use an available local stdio server offline. The optional MCP 0.0.5 executable is `soxa-mcp` after installation. An initial `npx -y @soxa-ui/mcp@0.0.5` may require network access. Never infer the UI version from this pin. If tools are namespaced, use the discovered names. Only use HTTP documentation when available and pinned to the same release.

For Vue 1.4.3 the local calls are

```text
list_versions {}
get_component {"version":"1.4.3","audience":"consumer","framework":"vue","component":"select"}
list_documents {"version":"1.4.3","audience":"consumer","framework":"vue","component":"select"}
```

`list_versions` returns `versions`. Paged lists return `items`. Reads return JSON fragments in `text`. Repeat with `offset` set to each returned `nextOffset` until null. Join text in order before parsing. Check provenance, documentation revision and coverage. Use `list_components` for identifiers, `get_installation` or `styling_guide` for relevant guide IDs, then `get_document` by `id`. Use `all` only for shared documents.

A component filter can return only generated API. Inspect relevant binding guides and `list_examples` without that filter. Read `get_example` with the same boundary and both `id` and `example`. For Vue Select on 1.4.3 call `get_document` with `id: "vue-bindings"`, then `get_example` with `id: "vue-bindings"` and `example: "recipes"`. The example ID alone cannot identify a document. The pair `vue-list-pointer` and `list-pointer` demonstrates ListBox. The guide status `sample` covers a slice, `pending` signals a gap.

If the exact release is missing, report the requested and available versions. Check installed types and examples. In setup API schema 1 find the component by `components[].id`, its `frameworks[adapter]` export and `contracts[component.contract]`. Confirm adapter-specific syntax from its declarations. If evidence is insufficient, name the unresolved binding or behavior. Never infer entitlement to Pro materials from a local UI installation.
