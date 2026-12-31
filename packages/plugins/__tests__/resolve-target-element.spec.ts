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
	it('separates the initial read from notifications and shares subsequent lookups', async () => {
		const scope = iframeDocument()
		const query = vi.spyOn(scope, 'querySelector')
		const first = vi.fn()
		const second = vi.fn()
		const one = watchTargetElement(scope, 'section#host', first)
		const two = watchTargetElement(scope, 'section#host', second)
		onTestFinished(one.unsubscribe)
		onTestFinished(two.unsubscribe)

		expect(one.current).toBeNull()
		expect(two.current).toBeNull()
		expect(first).not.toHaveBeenCalled()
		expect(second).not.toHaveBeenCalled()
		query.mockClear()

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		await Promise.resolve()

		expect(query).toHaveBeenCalledTimes(1)
		expect(first).toHaveBeenCalledExactlyOnceWith(host)
		expect(second).toHaveBeenCalledExactlyOnceWith(host)

		one.unsubscribe()
		scope.body.prepend(host)
		await Promise.resolve()

		expect(query).toHaveBeenCalledTimes(1)
		expect(second).toHaveBeenCalledTimes(1)

		host.remove()
		await Promise.resolve()

		expect(first).toHaveBeenCalledTimes(1)
		expect(second).toHaveBeenLastCalledWith(null)

		two.unsubscribe()
		query.mockClear()
		scope.body.append(host)
		await Promise.resolve()

		expect(query).not.toHaveBeenCalled()
		expect(second).toHaveBeenCalledTimes(2)
	})

	it('reconciles a host inserted and removed between two subscriptions and delivery', async () => {
		const scope = iframeDocument()
		const first = vi.fn()
		const second = vi.fn()
		onTestFinished(watchTargetElement(scope, '#host', first).unsubscribe)

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		const watch = watchTargetElement(scope, '#host', second)
		onTestFinished(watch.unsubscribe)
		host.remove()
		await Promise.resolve()

		expect(watch.current).toBe(host)
		expect(first).not.toHaveBeenCalled()
		expect(second).toHaveBeenCalledExactlyOnceWith(null)
	})

	it('skips cancelled listeners and leaves new subscriptions out of the current delivery', async () => {
		const scope = iframeDocument()
		const cancelled = vi.fn()
		const late = vi.fn()
		const query = vi.spyOn(scope, 'querySelector')
		const first = watchTargetElement(scope, '#host', () => {
			second.unsubscribe()
			onTestFinished(watchTargetElement(scope, 'section.late', late).unsubscribe)
		})
		const second = watchTargetElement(scope, '#host', cancelled)
		onTestFinished(first.unsubscribe)
		onTestFinished(second.unsubscribe)

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		await Promise.resolve()

		expect(cancelled).not.toHaveBeenCalled()
		expect(late).not.toHaveBeenCalled()
		expect(query.mock.calls.filter(([selector]) => selector === 'section.late')).toHaveLength(1)
	})

	it('uses the ID index while waiting for a missing host in standards mode', async () => {
		const scope = document.implementation.createHTMLDocument()
		const query = vi.spyOn(scope, 'querySelector')
		const listen = vi.fn()
		const watch = watchTargetElement(scope, '#host', listen)
		onTestFinished(watch.unsubscribe)
		query.mockClear()

		scope.body.append(scope.createElement('span'))
		await Promise.resolve()

		const host = scope.createElement('section')
		host.id = 'host'
		scope.body.append(host)
		await Promise.resolve()

		expect(query).not.toHaveBeenCalled()
		expect(listen).toHaveBeenCalledExactlyOnceWith(host)
	})

	it('observes only direct children of html for the default body target', async () => {
		const scope = iframeDocument()
		const Observer = scope.defaultView?.MutationObserver ?? MutationObserver
		const observe = vi.spyOn(Observer.prototype, 'observe')
		onTestFinished(() => {
			observe.mockRestore()
		})

		const listen = vi.fn()
		const watch = watchTargetElement(scope, 'body', listen)
		onTestFinished(watch.unsubscribe)

		expect(watch.current).toBe(scope.body)
		expect(observe).toHaveBeenCalledExactlyOnceWith(scope.documentElement, {
			childList: true,
			subtree: false,
		})
		expect(listen).not.toHaveBeenCalled()

		const next = scope.createElement('body')
		scope.body.replaceWith(next)
		await Promise.resolve()

		expect(listen).toHaveBeenCalledExactlyOnceWith(next)
	})

	it.each(['#123', undefined, ''])(
		'does not notify or retry an inert selector %s',
		async (selector) => {
			const scope = iframeDocument()
			const query = vi.spyOn(scope, 'querySelector')
			const listen = vi.fn()
			const watch = watchTargetElement(scope, selector, listen)
			onTestFinished(watch.unsubscribe)
			query.mockClear()

			scope.body.append(scope.createElement('div'))
			await Promise.resolve()

			expect(watch.current).toBeNull()
			expect(query).not.toHaveBeenCalled()
			expect(listen).not.toHaveBeenCalled()
		},
	)
})
