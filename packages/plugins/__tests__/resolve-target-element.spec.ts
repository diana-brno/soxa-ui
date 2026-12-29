// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { resolveTargetElement } from '@soxa-ui/plugins'

describe('resolveTargetElement', () => {
	it('uses the supplied document for both matching and invalid selectors', () => {
		const frame = document.createElement('iframe')
		document.body.append(frame)

		try {
			const nested = frame.contentDocument
			if (!nested) throw new Error('Missing iframe document')

			const target = nested.createElement('section')
			target.id = 'layers'
			nested.body.append(target)

			expect(resolveTargetElement(nested, 'body > section#layers')).toBe(target)
			expect(resolveTargetElement(nested, '#123')).toBeNull()
		} finally {
			frame.remove()
		}
	})

	it.each([
		new DOMException('Access denied', 'SecurityError'),
		new SyntaxError('Unexpected token'),
	])('propagates unrelated lookup errors (%s)', (failure) => {
		const scope = document.implementation.createHTMLDocument()

		vi.spyOn(scope, 'querySelector').mockImplementation(() => {
			throw failure
		})

		expect(() => resolveTargetElement(scope, '#layers')).toThrow(failure)
	})
})
