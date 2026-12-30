import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { linkSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { extract } from 'tar'
import { archive, copy, stage } from './archive.mjs'
import { deliver, installed, put } from './export.mjs'
import { validate } from './validate.mjs'

// Pin the published revision so a new checkout cannot silently change the reference fixture.
const project = stage('reference')
mkdirSync(project)
writeFileSync(
	join(project, 'package.json'),
	JSON.stringify({
		private: true,
		dependencies: { '@soxa-ui/mcp': '0.0.5' },
	}),
)
execFileSync(
	process.execPath,
	[process.env.npm_execpath, 'install', '--ignore-scripts', '--no-audit', '--no-fund'],
	{ cwd: project },
)

const lock = JSON.parse(readFileSync(join(project, 'package-lock.json')))
assert.equal(
	lock.packages['node_modules/@soxa-ui/mcp'].integrity,
	'sha512-5xgda1jROAlgI92ICqFx2aR8MZER4bc4CLwX8pErGCE0ihRb9YHd3iYCtW2jnNFR5ikbTttkU7gKeLBVPkUsEA==',
)
const local = installed(project).open('1.4.3')
assert.equal(local.versions()[0].docsRevision, '99b27bab07e79440981cd37522d4873e5d4229b7')

const name = 'soxa-contract-1.0.0'
const root = stage(name)

copy(root, 'LICENSE', 'LICENSE')
for (const file of ['contract-v1.schema.json', 'validate.mjs', 'README.md'])
	copy(root, join(import.meta.dirname, file), file)

const fixtures = join(root, 'fixtures')
const pro = join(fixtures, 'pro')
const hash = put(pro, 'sample.json', { synthetic: true })
const synthetic = {
	schemaVersion: 1,
	product: 'soxa-pro',
	libraryVersion: '0.0.0-fixture',
	docsRevision: 'fixture',
	testedUiVersions: ['1.4.3'],
	records: [
		{
			kind: 'component',
			id: 'sample',
			framework: 'vue',
			audience: 'consumer',
			access: 'pro',
			path: 'sample.json',
			sha256: hash,
			source: 'fixture',
		},
	],
}
put(pro, 'index.json', synthetic)
validate(join(pro, 'index.json'))

const ui = join(fixtures, 'ui')
const sample = deliver(local, ui, (entry) => ['api-vue-select', 'vue-bindings'].includes(entry.id))
const invalid = {
	E_ACCESS: (index) => (index.records[0].access = 'unknown'),
	E_UI_VERSIONS: (index) => delete index.testedUiVersions,
	E_DUPLICATE: (index) => index.records.push(index.records[0]),
	E_PARENT: (index) => (index.records.find((r) => r.kind === 'example').documentId = 'missing'),
	E_SHA256: (index) => (index.records[0].sha256 = '0'.repeat(64)),
	E_PATH: (index) => (index.records[0].path = '../sample.json'),
}
for (const [error, mutate] of Object.entries(invalid)) {
	const isPro = error === 'E_UI_VERSIONS'
	const index = structuredClone(isPro ? synthetic : sample)
	mutate(index)
	put(isPro ? pro : ui, error + '.json', index)
}

const contract = await archive(root, name)
const cwd = stage('extracted')
mkdirSync(cwd)
await extract({ file: contract, cwd, strip: 1 })

function run(path, error) {
	const result = spawnSync(process.execPath, ['validate.mjs', path], { cwd, encoding: 'utf8' })
	assert.equal(result.status, error ? 1 : 0, result.stderr)
	if (error) assert.equal(result.stderr.trim(), error)
	else assert.match(result.stdout, /^OK /)
}

run('fixtures/ui/index.json')
run('fixtures/pro/index.json')
for (const error of Object.keys(invalid)) {
	const product = error === 'E_UI_VERSIONS' ? 'pro' : 'ui'
	run(join('fixtures', product, error + '.json'), error)
}

// Exercise platform path rules on real files outside the distributed examples.
const isolated = join(cwd, 'fixtures/pro')
const file = join(isolated, 'candidate.json')
const candidate = structuredClone(synthetic)

function reject(path, error) {
	candidate.records[0].path = path
	writeFileSync(file, JSON.stringify(candidate))
	assert.throws(() => validate(file), { message: error })
}

for (const path of [
	'/sample.json',
	'C:/sample.json',
	'..\\sample.json',
	'file:///sample.json',
	'sample.json:stream',
	'CON',
	'hidden./sample.json',
])
	reject(path, 'E_PATH')
writeFileSync(join(cwd, 'outside.json'), '{}')
linkSync(join(cwd, 'outside.json'), join(isolated, 'hardlink.json'))
reject('hardlink.json', 'E_PATH')
symlinkSync(
	isolated,
	join(cwd, 'fixtures/ui/linked'),
	process.platform === 'win32' ? 'junction' : 'dir',
)
const linked = structuredClone(sample)
linked.records[0].path = 'linked/sample.json'
put(join(cwd, 'fixtures/ui'), 'linked.json', linked)
run('fixtures/ui/linked.json', 'E_PATH')

const full = stage('ui')
const index = deliver(local, full)
const data = await archive(full, 'soxa-ui-' + index.libraryVersion + '-' + index.docsRevision)
const site = stage('site')
mkdirSync(site)
await extract({ file: data, cwd: site, strip: 1 })
run(join(site, 'index.json'))
