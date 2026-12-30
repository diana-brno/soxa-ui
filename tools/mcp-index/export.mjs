import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openCatalog } from '../ai-docs/mcp-catalog.mjs'
import { sha256, validate } from './validate.mjs'

export function put(directory, path, value) {
	const file = join(directory, path)
	mkdirSync(dirname(file), { recursive: true })
	const bytes = JSON.stringify(value, null, 2) + '\n'
	writeFileSync(file, bytes, { flag: 'wx' })
	return sha256(bytes)
}

/** Resolve from the consuming project so the exporter can run against an installed npm pin. */
export function installed(project) {
	const require = createRequire(resolve(project, 'package.json'))
	const read = (path) => JSON.parse(readFileSync(require.resolve('@soxa-ui/mcp/' + path)))
	const catalog = read('catalog.json')
	assert.equal(catalog.schemaVersion, 1)
	assert.equal(catalog.packageVersion, read('package.json').version)

	function open(version) {
		const entries = catalog.versions.filter((v) => v.libraryVersion === version)
		assert.equal(entries.length, 1, 'Expected one exact UI version from list_versions')
		const { directory, ...metadata } = entries[0]
		assert.match(version, /^\d+\.\d+\.\d+$/)
		assert.equal(directory, 'corpora/' + version)
		const path = dirname(require.resolve('@soxa-ui/mcp/' + directory + '/index.json'))
		const local = openCatalog([path])
		assert.deepEqual(local.versions(), [metadata])
		return local
	}

	return { catalog, open }
}

/** Preserve both MCP lookup keys for generated APIs and parent-scoped IDs for examples. */
export function deliver(local, directory, include = () => true) {
	const [provenance] = local.versions()
	const { libraryVersion, docsRevision, coverage } = provenance
	const records = []
	mkdirSync(directory)

	for (const framework of ['all', ...Object.keys(coverage)]) {
		const query = { version: libraryVersion, framework, audience: 'consumer' }
		const { documents } = local.select(query)

		for (const entry of documents) {
			if (entry.framework !== framework || !include(entry)) continue
			const { record } = local.document({ ...query, id: entry.id })
			const source = record.origin ?? record.sources[0]

			function add(kind, id, value) {
				const parent = kind === 'example' ? { documentId: record.id } : {}
				const path = `${framework}/${kind}/${kind === 'example' ? record.id + '/' : ''}${id}.json`
				const hash = put(directory, path, { provenance, documentId: record.id, value })
				records.push({
					kind,
					id,
					...parent,
					framework,
					audience: 'consumer',
					access: 'public',
					path,
					sha256: hash,
					source,
				})
			}

			add('document', record.id, record)
			if (record.topic === 'api') add('component', record.component, record)
			for (const example of record.examples) add('example', example.id, example)
		}
	}

	put(directory, 'index.json', {
		schemaVersion: 1,
		product: 'soxa-ui',
		libraryVersion,
		docsRevision,
		records,
	})
	return validate(join(directory, 'index.json'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [version, directory, project = '.'] = process.argv.slice(2)
	if (!version || !directory)
		throw new Error('Expected <exact-ui-version> <new-directory> [project]')
	const index = deliver(installed(project).open(version), directory)
	console.log(index.libraryVersion, index.docsRevision, index.records.length)
}
