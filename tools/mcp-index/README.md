# Soxa documentation contract 1.0.0

Extract this trusted archive into an empty directory. From its root, with Node 22.12, 24 or 26 and no npm install, run

```sh
node validate.mjs fixtures/ui/index.json
node validate.mjs fixtures/pro/index.json
node validate.mjs fixtures/ui/E_SHA256.json
node validate.mjs /path/to/your/index.json
```

The first two print OK. The third must exit 1 with E_SHA256. The UI slice includes the published Vue Select API as both document and component, the binding guide and its recipes example. It is a selection, so related documents and application imports may require the full corpus. The Pro record and its version pair are entirely synthetic.

## Produce an index

Use contract-v1.schema.json (JSON Schema draft 7) for shape and validate.mjs for the complete check. Use schemaVersion 1, an exact SemVer libraryVersion and an immutable docsRevision identifier. Never reuse a revision for changed content. Only soxa-pro supplies testedUiVersions, a nonempty unique list of **actually exercised** UI releases. Before a joint scenario also check that the exact UI version is in that list. Unlisted pairs remain unverified.

One record per retrieval key within a product, version and revision. Use consumer audience, an adapter or all for shared material, kind and id. Examples also need documentId pointing at a document in the same framework. Use public for UI. Classify each Pro record explicitly as public, free, pro or ultimate. Keep restricted payloads out of public documents, including attached examples and links. Source is a stable nonsecret identifier or plain HTTPS URL without credentials, query or fragment.

Use unique portable relative paths with forward slashes and separate files for each key. Hash the exact bytes with SHA-256, lowercase hex. Product-specific bodies remain opaque to this validator. UI JSON envelopes contain provenance, documentId and value (the reconstructed MCP result). For Pro supply your own reader. The website must enforce access before any lookup, count or cache hit.

## Import

Authenticate the artifact and verify its external digest first. Reject absolute or traversing archive entries, aliases, links and special files before extraction. Validate inside a fresh, private, immutable staging directory. Import only indexed paths. Pin product, release and revision separately and run the product reader checks before atomically switching the active pointer. Preserve the prior directory and pointer for rollback. Validation alone proves neither origin nor access rights.

Exit 0 means valid, 2 means usage, 1 means reject. Invalid fixture names give the expected error. E_ACCESS rejects classification, E_UI_VERSIONS rejects tested versions, E_DUPLICATE rejects repeated keys, E_PARENT rejects invalid parents, E_PATH rejects unsafe or missing files and E_SHA256 rejects damaged content. E_INDEX, E_IO, E_SCHEMA, E_VERSION and E_SOURCE indicate unreadable index, I/O failure, incompatible shape, invalid version or invalid provenance. Coordinate mandatory changes between producers. Use a new schema major for incompatible changes and keep both readers during migration.
