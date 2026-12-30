import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { serve } from '../ai-docs/consumer-browser.mjs'
import { exercise } from './period-browser.mjs'

const root = mkdtempSync(join(tmpdir(), 'soxa-period-'))
const targets = {
	vue: ['PeriodFilter.vue', 'src/App.vue'],
	react: ['React.tsx', 'src/App.tsx'],
	solid: ['Solid.tsx', 'src/App.tsx'],
	svelte: ['Period.svelte', 'src/App.svelte'],
	webc: ['webc.js', 'src/period.js'],
	angular: ['angular.ts', 'src/app/app.ts'],
	nuxt: ['PeriodFilter.vue', 'app/app.vue'],
	next: ['React.tsx', 'app/period.tsx'],
}
const ssr = {
	nuxt: ['.output/server/index.mjs'],
	next: ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '0'],
}
const pins = JSON.parse(readFileSync('docs/ai/1.4.3/manifest.json')).packages

function prepare(name) {
	const [source, target] = targets[name]
	const cwd = join(root, name)
	const write = (path, data) => writeFileSync(join(cwd, path), data)

	cpSync(join('tools/install-smoke/projects', name), cwd, { recursive: true })
	copyFileSync(join(import.meta.dirname, 'period', source), join(cwd, target))
	if (name === 'next')
		write(
			'app/page.tsx',
			"import { App } from './period'\nexport default function Page(){return <App />}\n",
		)
	if (name === 'webc')
		write(
			'index.html',
			'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><button>Toggle</button><output></output><script type="module" src="/src/period.js"></script></html>',
		)

	const manifest = JSON.parse(readFileSync(join(cwd, 'package.json')))
	const adapter = '@soxa-ui/' + ({ nuxt: 'vue', next: 'react' }[name] ?? name)
	const dependencies = manifest.dependencies ?? manifest.devDependencies
	Object.assign(dependencies, pins, { [adapter]: '1.4.3' })
	if (adapter !== '@soxa-ui/vue') delete dependencies['@soxa-ui/vue']
	write('package.json', JSON.stringify(manifest, null, 2))

	function npm(...args) {
		execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
			cwd,
			stdio: 'inherit',
		})
	}

	npm('install', '--no-audit', '--no-fund', '--prefer-offline')
	const info = JSON.parse(
		execFileSync(process.execPath, [
			'skills/soxa-ui/scripts/resolve.mjs',
			cwd,
			adapter.split('/')[1],
		]),
	)
	assert.equal(info.libraryVersion, '1.4.3')
	npm('run', 'typecheck')
	npm('run', 'build')
	return cwd
}

const requested = process.argv.slice(2)
console.log(root)
const browser = await chromium.launch()
try {
	for (const name of requested.length ? requested : Object.keys(targets)) {
		assert.ok(Object.hasOwn(targets, name))
		console.log('Checking', name)
		try {
			const cwd = prepare(name)
			const args =
				ssr[name] ??
				(name === 'angular'
					? [join(import.meta.dirname, '../ai-docs/static-server.mjs')]
					: [
							'node_modules/vite/bin/vite.js',
							'preview',
							'--host',
							'127.0.0.1',
							'--port',
							'0',
						])
			const { server, url } = await serve(cwd, args)
			try {
				await exercise(browser, url, name, Boolean(ssr[name]))
				console.log('PASS', name)
			} finally {
				server.kill()
			}
		} catch (error) {
			console.error('FAIL', name, error)
			process.exitCode = 1
		}
	}
} finally {
	await browser.close()
}
