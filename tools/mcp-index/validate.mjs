import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const schema = JSON.parse(readFileSync(new URL('./contract-v1.schema.json', import.meta.url)))
const { version, id, record } = schema.definitions

export function sha256(bytes) {
	return createHash('sha256').update(bytes).digest('hex')
}

function check(condition, code) {
	if (!condition) throw new Error(code)
}

function matches(value, rule) {
	return typeof value === 'string' && new RegExp(rule.pattern).test(value)
}

function fields(value, definition) {
	check(value && typeof value === 'object' && !Array.isArray(value), 'E_SCHEMA')
	check(
		definition.required.every((key) => Object.hasOwn(value, key)),
		'E_SCHEMA',
	)
	check(
		Object.keys(value).every((key) => Object.hasOwn(definition.properties, key)),
		'E_SCHEMA',
	)
}

/** Resolve only regular files in an already isolated, immutable staging directory. */
function read(root, path) {
	let file = root
	const parts = path.split('/')

	for (const [i, part] of parts.entries()) {
		check(
			!part.endsWith('.') && !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part),
			'E_PATH',
		)
		file = join(file, part)
		const stat = lstatSync(file, { throwIfNoEntry: false })
		check(stat && !stat.isSymbolicLink(), 'E_PATH')
		if (i === parts.length - 1) check(stat.isFile() && stat.nlink === 1, 'E_PATH')
		else check(stat.isDirectory(), 'E_PATH')
	}

	return readFileSync(file)
}

function validateHeader(index) {
	fields(index, schema)
	const rules = schema.properties

	check(
		index.schemaVersion === rules.schemaVersion.const &&
			rules.product.enum.includes(index.product),
		'E_SCHEMA',
	)
	check(
		matches(index.libraryVersion, version) && matches(index.docsRevision, rules.docsRevision),
		'E_VERSION',
	)
	check(Array.isArray(index.records) && index.records.length, 'E_SCHEMA')

	if (index.product === 'soxa-ui') {
		check(!Object.hasOwn(index, 'testedUiVersions'), 'E_UI_VERSIONS')
		return
	}

	const tested = index.testedUiVersions
	check(
		Array.isArray(tested) &&
			tested.length &&
			new Set(tested).size === tested.length &&
			tested.every((v) => matches(v, version)),
		'E_UI_VERSIONS',
	)
}

/** Read one complete delivery. No record becomes available until the entire index passes. */
export function validate(file) {
	const root = dirname(resolve(file))
	let index
	try {
		check(lstatSync(file).isFile(), 'E_INDEX')
		index = JSON.parse(readFileSync(file, 'utf8'))
	} catch {
		throw new Error('E_INDEX')
	}
	validateHeader(index)

	const keys = new Set()
	const paths = new Set()
	const rules = record.properties

	for (const item of index.records) {
		fields(item, record)
		const { kind, framework, audience, access, documentId, path, source } = item

		check(rules.kind.enum.includes(kind) && matches(item.id, id), 'E_SCHEMA')
		check(
			rules.framework.enum.includes(framework) && audience === rules.audience.const,
			'E_SCHEMA',
		)
		check(
			rules.access.enum.includes(access) &&
				(index.product === 'soxa-pro' || access === 'public'),
			'E_ACCESS',
		)
		check(
			kind === 'example' ? matches(documentId, id) : !Object.hasOwn(item, 'documentId'),
			'E_PARENT',
		)
		check(matches(source, rules.source), 'E_SOURCE')
		if (source.startsWith('https://')) check(URL.canParse(source), 'E_SOURCE')

		const key = JSON.stringify([framework, kind, item.id, documentId])
		check(!keys.has(key), 'E_DUPLICATE')
		keys.add(key)

		check(matches(path, rules.path) && !paths.has(path.toLowerCase()), 'E_PATH')
		paths.add(path.toLowerCase())
	}

	for (const item of index.records) {
		if (item.kind === 'example') {
			check(
				keys.has(JSON.stringify([item.framework, 'document', item.documentId, null])),
				'E_PARENT',
			)
		}

		check(
			matches(item.sha256, rules.sha256) && sha256(read(root, item.path)) === item.sha256,
			'E_SHA256',
		)
	}

	return index
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	if (process.argv.length !== 3) {
		console.error('Usage: node validate.mjs <index.json>')
		process.exitCode = 2
	} else {
		try {
			const index = validate(process.argv[2])
			console.log(
				'OK',
				index.product,
				index.libraryVersion,
				index.docsRevision,
				index.records.length,
			)
		} catch (error) {
			console.error(/^E_[A-Z0-9_]+$/.test(error.message) ? error.message : 'E_IO')
			process.exitCode = 1
		}
	}
}
