// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { TCheckBox, TInput, TTextarea } from '@soxa-ui/core'
import { TElementPlugin, TInputBoolPlugin, TInputPlugin, TPluginBundle } from '../src'

beforeEach(() => {
	vi.useFakeTimers({
		toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
	})
})

afterEach(() => {
	vi.restoreAllMocks()
	vi.useRealTimers()
	document.body.replaceChildren()
})

function bind(bundle: TPluginBundle, root: HTMLElement): void {
	const element = bundle.get(TElementPlugin)

	if (!element) throw new Error('Missing element plugin')

	onTestFinished(() => bundle.destroy())
	element.element = root
}

describe('TInputBoolPlugin', () => {
	it('listens to the external form after insertion, before the first frame', async () => {
		const ctrl = new TCheckBox()
		const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputBoolPlugin)
		const form = document.createElement('form')
		const root = document.createElement('span')
		const input = document.createElement('input')

		form.id = 'external'
		input.type = 'checkbox'
		input.setAttribute('form', form.id)
		root.append(input)
		bind(bundle, root)

		document.body.append(root, form)
		input.click()

		expect(ctrl.value).toBe(true)

		form.reset()
		await Promise.resolve()

		expect(ctrl.value).toBe(false)
		expect(input.checked).toBe(false)
	})

	it('keeps the original value when ready finds the field in a shadow tree', async () => {
		const ctrl = new TCheckBox({ value: true })
		const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputBoolPlugin)
		const host = document.createElement('div')
		const shadow = host.attachShadow({ mode: 'open' })
		const form = document.createElement('form')
		const root = document.createElement('span')
		const input = document.createElement('input')

		input.type = 'checkbox'
		input.checked = true
		root.append(input)
		bind(bundle, root)

		document.body.append(host)
		shadow.append(form)
		form.append(root)

		input.click()

		expect(ctrl.value).toBe(false)

		vi.advanceTimersToNextFrame()
		form.reset()
		await Promise.resolve()

		expect(ctrl.value).toBe(true)
		expect(input.checked).toBe(true)
	})

	it.each([true, false])(
		'waits for handlers after a mid-dispatch microtask (cancel: %s)',
		(cancel) => {
			const ctrl = new TCheckBox()
			const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputBoolPlugin)
			const form = document.createElement('form')
			const input = document.createElement('input')

			input.type = 'checkbox'
			form.append(input)
			bind(bundle, form)

			document.body.append(form)
			input.click()

			expect(ctrl.value).toBe(true)

			// Model Chromium running the capture listener's microtask before the target listener.
			vi.spyOn(globalThis, 'queueMicrotask').mockImplementationOnce((run) => run())

			if (cancel) form.addEventListener('reset', (event) => event.preventDefault())

			form.reset()

			expect(ctrl.value).toBe(true)

			vi.advanceTimersByTime(0)

			expect(ctrl.value).toBe(cancel)
			expect(input.checked).toBe(cancel)
		},
	)
})

function textField<C extends TInput | TTextarea>(
	ctrl: C,
	field: HTMLInputElement | HTMLTextAreaElement,
	parent: ParentNode = document.body,
) {
	const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputPlugin)
	const root = document.createElement('div')

	ctrl.value = 'abc'
	field.value = ctrl.value
	root.append(field)
	parent.append(root)
	bind(bundle, root)
	vi.advanceTimersToNextFrame()
	field.focus()

	return ctrl
}

describe('TInputPlugin', () => {
	it('restores a backward textarea selection when a handler substitutes the old value', () => {
		const host = document.createElement('div')

		document.body.append(host)

		const field = document.createElement('textarea')
		const ctrl = textField(new TTextarea(), field, host.attachShadow({ mode: 'open' }))

		ctrl.events.on('change:value:before', (event) => {
			event.value = event.oldValue
		})

		field.setSelectionRange(1, 2, 'backward')

		field.dispatchEvent(new InputEvent('beforeinput'))
		field.value = 'axc'
		field.dispatchEvent(new InputEvent('input'))

		expect(field.value).toBe('abc')
		expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
			1,
			2,
			'backward',
		])
	})

	it.each(['canceled', 'changed text', 'blur', 'no edit'])(
		'discards an unmatched beforeinput after %s',
		(reason) => {
			const field = document.createElement('input')
			const ctrl = textField(new TInput(), field)

			field.setSelectionRange(1, 1)

			if (reason === 'canceled') {
				field.addEventListener('beforeinput', (event) => event.preventDefault())
			}

			field.dispatchEvent(new InputEvent('beforeinput', { cancelable: true }))

			if (reason === 'changed text') {
				ctrl.value = 'new'
				field.value = ctrl.value
			}

			if (reason === 'blur') {
				field.blur()
				field.focus()
			}

			if (reason === 'no edit') vi.advanceTimersByTime(0)

			const restore = vi.spyOn(field, 'setSelectionRange')
			ctrl.events.on('change:value:before', (event) => event.preventDefault())

			field.value = 'autofill'
			field.dispatchEvent(new InputEvent('input'))

			expect(field.value).toBe(ctrl.value)
			expect(restore).not.toHaveBeenCalled()
		},
	)

	it('leaves focus with the control chosen by a veto handler', () => {
		const field = document.createElement('input')
		const ctrl = textField(new TInput(), field)
		const button = document.createElement('button')

		document.body.append(button)

		ctrl.events.on('change:value:before', (event) => {
			event.preventDefault()
			button.focus()
		})

		const restore = vi.spyOn(field, 'setSelectionRange')

		field.dispatchEvent(new InputEvent('beforeinput'))
		field.value = 'axc'
		field.dispatchEvent(new InputEvent('input'))

		expect(field.value).toBe('abc')
		expect(document.activeElement).toBe(button)
		expect(restore).not.toHaveBeenCalled()
	})

	it('restores email text without calling the unsupported selection API', () => {
		const field = document.createElement('input')
		field.type = 'email'

		const ctrl = textField(new TInput(), field)
		const restore = vi.spyOn(field, 'setSelectionRange')

		ctrl.events.on('change:value:before', (event) => event.preventDefault())

		field.dispatchEvent(new InputEvent('beforeinput'))
		field.value = 'a@example.com'
		field.dispatchEvent(new InputEvent('input'))

		expect(field.value).toBe('abc')
		expect(restore).not.toHaveBeenCalled()
	})
})
