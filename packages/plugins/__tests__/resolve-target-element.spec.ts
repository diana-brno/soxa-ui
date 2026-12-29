// @vitest-environment jsdom

import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { resolveTargetElement } from '@soxa-ui/plugins'

function iframeDocument(): Document {
	const frame = document.createElement('iframe')
	document.body.append(frame)
	onTestFinished(() => frame.remove())

	const nested = frame.contentDocument
	if (!nested) throw new Error('Missing iframe document')

	return nested
}

describe('resolveTargetElement', () => {
	it.each([null, undefined, ''])('skips the lookup for an empty target (%s)', (selector) => {
		const scope = document.implementation.createHTMLDocument()
		const query = vi.spyOn(scope, 'querySelector')

		expect(resolveTargetElement(scope, selector)).toBeNull()
		expect(query).not.toHaveBeenCalled()
	})

	it('handles an invalid selector in a document without a window', () => {
		const detached = document.implementation.createHTMLDocument()

		expect(detached.defaultView).toBeNull()
		expect(resolveTargetElement(detached, '#123')).toBeNull()
	})

	it('uses the supplied document for both matching and invalid selectors', () => {
		const nested = iframeDocument()

		const target = nested.createElement('section')
		target.id = 'layers'
		nested.body.append(target)

		expect(resolveTargetElement(nested, 'body > section#layers')).toBe(target)
		expect(resolveTargetElement(nested, '#123')).toBeNull()
	})

	it('handles an invalid selector in a detached document created by another window', () => {
		const nested = iframeDocument()

		const detached = nested.implementation.createHTMLDocument()

		expect(detached.defaultView).toBeNull()
		expect(resolveTargetElement(detached, '#123')).toBeNull()
	})

	it('handles a DOM syntax error from the caller when querying another window', () => {
		const nested = iframeDocument()

		vi.spyOn(nested, 'querySelector').mockImplementationOnce(() => {
			throw new DOMException('Invalid selector', 'SyntaxError')
		})

		expect(resolveTargetElement(nested, '#123')).toBeNull()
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
