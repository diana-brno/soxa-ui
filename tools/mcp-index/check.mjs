import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { callTool } from '../ai-docs/mcp-tools.mjs'
import { stage } from './archive.mjs'
import { deliver, installed } from './export.mjs'
import { validate } from './validate.mjs'

const source = installed(process.argv[2] ?? '.')

/** Test the website's in-process read boundary without assuming a cloud transport. */
function activate(directory, expected) {
	const index = validate(join(directory, 'index.json'))
	assert.equal(index.product, 'soxa-ui')
	assert.equal(index.libraryVersion, expected.libraryVersion)
	assert.equal(index.docsRevision, expected.docsRevision)

	const key = ({ framework, kind, id, documentId }) =>
		JSON.stringify([framework, kind, id, documentId])
	const paths = new Map(index.records.map((item) => [key(item), item.path]))

	return (query) => {
		assert.equal(query.version, index.libraryVersion)
		assert.equal(query.audience, 'consumer')
		const path = paths.get(key(query))
		assert.ok(path, 'No exact public entry')
		return JSON.parse(readFileSync(join(directory, path)))
	}
}

function compare(local, read, version, entry) {
	const { kind, id, framework, audience, documentId } = entry
	const args = { version, framework, audience, limit: 16000 }
	if (kind === 'component') args.component = id
	if (kind === 'document') args.id = id
	if (kind === 'example') Object.assign(args, { id: documentId, example: id })

	let text = ''
	let chunk
	do {
		chunk = callTool(local, 'get_' + kind, { ...args, offset: text.length })
		assert.equal(chunk.offset, text.length)
		text += chunk.text
	} while (chunk.nextOffset !== null)

	const remote = read({ version, framework, audience, kind, id, documentId })
	assert.deepEqual(remote, {
		provenance: chunk.provenance,
		documentId: chunk.documentId,
		value: JSON.parse(text),
	})
	const parent =
		kind === 'example'
			? read({ version, framework, audience, kind: 'document', id: documentId }).value
			: remote.value
	assert.equal(entry.source, parent.origin ?? parent.sources[0])
}

assert.throws(() => source.open('latest'))
assert.throws(() => source.open('^1.4.3'))
for (const metadata of source.catalog.versions) {
	const version = metadata.libraryVersion
	const local = source.open(version)
	const directory = stage('public')

	try {
		const index = deliver(local, directory)
		let active = activate(directory, metadata)
		let count = 0

		for (const framework of ['all', ...Object.keys(metadata.coverage)]) {
			const query = { version, audience: 'consumer', framework }
			const { documents } = local.select(query)
			for (const doc of documents) {
				if (doc.framework !== framework) continue
				count += 1 + Number(doc.topic === 'api') + doc.examples.length
			}
		}

		assert.equal(index.records.length, count)
		for (const item of index.records) compare(local, active, version, item)
		console.log('Verified', version, index.docsRevision, count)

		if (version === '1.4.3') {
			const query = {
				version,
				framework: 'vue',
				kind: 'component',
				id: 'select',
				audience: 'consumer',
			}
			const select = active(query)
			assert.throws(() => active({ ...query, version: '1.4.1' }))
			assert.throws(() => active({ ...query, framework: 'nuxt' }))
			assert.throws(() => active({ ...query, audience: 'contributor' }))

			const candidate = join(dirname(directory), 'candidate')
			const next = deliver(local, candidate, (doc) => doc.id === 'api-vue-select')
			writeFileSync(join(candidate, next.records[0].path), 'damaged')

			assert.throws(() => {
				active = activate(candidate, metadata)
			}, /E_SHA256/)
			assert.deepEqual(active(query), select)
		}
	} finally {
		const parent = dirname(directory)
		if (dirname(parent) === resolve(tmpdir()) && basename(parent).startsWith('soxa-delivery-'))
			rmSync(parent, { recursive: true, force: true })
	}
}
