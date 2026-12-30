import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { extract } from 'tar'
import { archive, copy, stage } from '../mcp-index/archive.mjs'
import { sha256 } from '../mcp-index/validate.mjs'

const version = '0.1.0'
const name = 'soxa-ui-skill-' + version
const root = stage(name)
const files = [
	'LICENSE',
	'INSTALL.md',
	'soxa-ui/SKILL.md',
	'soxa-ui/scripts/resolve.mjs',
	...['install', 'adapters', 'theme', 'lookup'].map(
		(topic) => 'soxa-ui/references/' + topic + '.md',
	),
]
const hashes = {}

for (const file of files) {
	const source =
		file === 'LICENSE'
			? file
			: file === 'INSTALL.md'
				? 'tools/consumer/install.md'
				: join('skills', file)
	copy(root, source, file)
	hashes[file] = sha256(readFileSync(join(root, file)))
}
writeFileSync(
	join(root, 'manifest.json'),
	JSON.stringify({ name: 'soxa-ui', version, files: hashes }, null, 2) + '\n',
)

const file = await archive(root, name)
const app = stage('app')
const directory = join(app, '.agents', 'skills')
mkdirSync(directory, { recursive: true })
const seen = []
await extract({ file, cwd: directory, strip: 1, onReadEntry: (entry) => seen.push(entry.path) })
assert.deepEqual(seen.sort(), [...files, 'manifest.json'].map((path) => name + '/' + path).sort())

for (const [path, hash] of Object.entries(hashes))
	assert.equal(sha256(readFileSync(join(directory, path))), hash)

// The target workspace can resolve a different installation from the monorepo root.
function fixture(workspace, version) {
	for (const pkg of ['vue', 'setup', 'core', 'plugins']) {
		const dir = join(workspace, 'node_modules', '@soxa-ui', pkg)
		mkdirSync(dir, { recursive: true })
		writeFileSync(
			join(dir, 'package.json'),
			JSON.stringify({ name: '@soxa-ui/' + pkg, version }),
		)
		writeFileSync(join(dir, 'index.js'), 'throw new Error("Runtime must not load")')
		if (pkg === 'setup')
			writeFileSync(join(dir, 'api.json'), JSON.stringify({ libraryVersion: version }))
	}
}

const child = join(app, 'apps', 'target')
fixture(app, '1.4.2')
fixture(child, '1.4.3')
const script = join(directory, 'soxa-ui/scripts/resolve.mjs')
const run = () =>
	JSON.parse(execFileSync(process.execPath, [script, child, 'vue'], { stdio: 'pipe' }))
assert.equal(run().adapter.version, '1.4.3')
writeFileSync(join(child, 'node_modules/@soxa-ui/setup/api.json'), '{"libraryVersion":"1.0.0"}')
assert.throws(run, /Soxa UI release mismatch/)
console.log('Verified isolated skill at', directory)
