// @vitest-environment jsdom

import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { resolveTargetElement, watchTargetElement } from '@soxa-ui/plugins'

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

describe('watchTargetElement', () => {
	it('shares lookups, skips moves and stops after the last listener', async () => {
		const scope = iframeDocument()
		const query = vi.spyOn(scope, 'querySelector')
		const first = vi.fn()
		const second = vi.fn()
		const stopFirst = watchTargetElement(scope, '#host', first)
		const stopSecond = watchTargetElement(scope, '#host', second)
		onTestFinished(stopFirst)
		onTestFinished(stopSecond)

		expect(first).toHaveBeenCalledWith(null)
		expect(second).toHaveBeenCalledWith(null)
		query.mockClear()

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		await Promise.resolve()

		expect(query).toHaveBeenCalledTimes(1)
		expect(first).toHaveBeenLastCalledWith(host)
		expect(second).toHaveBeenLastCalledWith(host)

		stopFirst()
		scope.body.prepend(host)
		await Promise.resolve()

		expect(query).toHaveBeenCalledTimes(1)
		expect(second).toHaveBeenCalledTimes(2)

		host.remove()
		await Promise.resolve()

		expect(first).toHaveBeenCalledTimes(2)
		expect(second).toHaveBeenLastCalledWith(null)

		stopSecond()
		query.mockClear()
		scope.body.append(host)
		await Promise.resolve()

		expect(query).not.toHaveBeenCalled()
		expect(second).toHaveBeenCalledTimes(3)
	})

	it('reconciles a host inserted and removed between two subscriptions and delivery', async () => {
		const scope = iframeDocument()
		const first = vi.fn()
		const second = vi.fn()
		onTestFinished(watchTargetElement(scope, '#host', first))

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		onTestFinished(watchTargetElement(scope, '#host', second))
		host.remove()
		await Promise.resolve()

		expect(first).toHaveBeenCalledTimes(1)
		expect(second).toHaveBeenNthCalledWith(1, host)
		expect(second).toHaveBeenNthCalledWith(2, null)
	})

	it('does not retry invalid selectors on DOM changes', async () => {
		const scope = iframeDocument()
		const query = vi.spyOn(scope, 'querySelector')
		const listen = vi.fn()
		onTestFinished(watchTargetElement(scope, '#123', listen))

		scope.body.append(scope.createElement('div'))
		await Promise.resolve()

		expect(query).toHaveBeenCalledTimes(1)
		expect(listen).toHaveBeenCalledExactlyOnceWith(null)
	})
})
