import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { create } from 'tar'
import { sha256 } from './validate.mjs'

export function stage(name) {
	return join(mkdtempSync(join(tmpdir(), 'soxa-delivery-')), name)
}

/** Allowlist text inputs and normalize line endings across Git checkouts. */
export function copy(root, source, target) {
	const file = join(root, target)
	mkdirSync(dirname(file), { recursive: true })
	writeFileSync(file, readFileSync(source, 'utf8').replaceAll('\r\n', '\n'), { flag: 'wx' })
}

export async function archive(root, name) {
	const output = join('dist', 'consumer')
	mkdirSync(output, { recursive: true })
	const file = join(output, name + '.tgz')
	const paths = readdirSync(root, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) =>
			join(entry.parentPath, entry.name)
				.slice(root.length + 1)
				.replaceAll('\\', '/'),
		)
		.sort()
	await create(
		{ file, cwd: root, prefix: name, portable: true, noMtime: true, gzip: true },
		paths,
	)
	const hash = sha256(readFileSync(file))
	writeFileSync(file + '.sha256', hash + '  ' + name + '.tgz\n')
	console.log(file, hash)
	return file
}
