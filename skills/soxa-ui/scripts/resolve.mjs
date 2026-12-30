import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

const [directory, framework] = process.argv.slice(2)
if (!directory || !['vue', 'react', 'angular', 'solid', 'svelte', 'webc'].includes(framework))
	throw new Error('Expected <app-directory> <vue|react|angular|solid|svelte|webc>')

// Several adapters expose only their entry point. Locate the owning manifest without loading JS.
function locate(from, name) {
	const entry = createRequire(from).resolve(name)
	let parent = dirname(entry)

	while (parent !== dirname(parent)) {
		const manifest = join(parent, 'package.json')
		try {
			const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
			if (pkg.name === name) return { name, version: pkg.version, entry }
		} catch (error) {
			if (error.code !== 'ENOENT') throw error
		}

		parent = dirname(parent)
	}

	throw new Error('No package manifest for ' + name)
}

const adapter = locate(resolve(directory, 'package.json'), '@soxa-ui/' + framework)
const setup = locate(adapter.entry, '@soxa-ui/setup')
const core = locate(setup.entry, '@soxa-ui/core')
const plugins = locate(setup.entry, '@soxa-ui/plugins')
const api = createRequire(adapter.entry).resolve('@soxa-ui/setup/api.json')
const { libraryVersion } = JSON.parse(readFileSync(api, 'utf8'))

console.log(JSON.stringify({ adapter, setup, core, plugins, api, libraryVersion }, null, 2))
if (
	[setup.version, core.version, plugins.version, libraryVersion].some(
		(v) => v !== adapter.version,
	)
) {
	console.error('Soxa UI release mismatch')
	process.exitCode = 1
}
