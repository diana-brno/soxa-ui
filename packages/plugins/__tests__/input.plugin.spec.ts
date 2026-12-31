// @vitest-environment jsdom
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { TInput, TTextarea } from '@soxa-ui/core'
import { TElementPlugin, TInputPlugin, TPluginBundle } from '../src'
import { watchFormReset } from '../src/custom/input/form-reset'

afterEach(() => {
	vi.restoreAllMocks()
	document.body.replaceChildren()
})

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function bind(
	field: HTMLInputElement | HTMLTextAreaElement,
	ctrl: TInput | TTextarea,
	parent: ParentNode = document.body,
) {
	const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputPlugin)
	const element = bundle.get(TElementPlugin)

	if (!element) throw new Error('Missing element plugin')

	onTestFinished(() => bundle.destroy())

	const root = document.createElement('div')
	field.value = ctrl.value ?? ''
	root.append(field)
	parent.append(root)
	element.element = root

	await frame()

	return element
}

it('restores a rejected textarea replacement with its original selection direction', async () => {
	const ctrl = new TTextarea({ value: 'abc' })
	const field = document.createElement('textarea')

	await bind(field, ctrl)
	ctrl.events.on('change:value:before', (event) => {
		event.value = event.oldValue
	})

	field.focus()
	field.setSelectionRange(1, 2, 'backward')

	const init = { data: 'x', inputType: 'insertText', bubbles: true }

	field.dispatchEvent(new InputEvent('beforeinput', init))
	field.setRangeText('x', 1, 2, 'end')
	field.dispatchEvent(new InputEvent('input', init))

	expect(field.value).toBe('abc')
	expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([
		1,
		2,
		'backward',
	])
})

it.each([
	['deleteContentForward', 1, 1],
	['deleteContentBackward', 2, 2],
	['deleteContentForward', 1, 2],
	['deleteContentBackward', 1, 2],
] as const)('restores a vetoed %s at [%i, %i]', async (inputType, start, end) => {
	const ctrl = new TInput({ value: 'abc' })
	const field = document.createElement('input')

	await bind(field, ctrl)
	ctrl.events.on('change:value:before', (event) => event.preventDefault())

	field.focus()
	field.setSelectionRange(start, end)
	field.dispatchEvent(new InputEvent('beforeinput', { inputType }))
	field.setRangeText('', 1, 2, 'end')
	field.dispatchEvent(new InputEvent('input', { inputType }))

	expect(field.value).toBe('abc')
	expect([field.selectionStart, field.selectionEnd]).toEqual([start, end])
})

it('keeps the caret before a rejected forward deletion without beforeinput', async () => {
	const ctrl = new TInput({ value: 'abc' })
	const field = document.createElement('input')

	await bind(field, ctrl)
	ctrl.events.on('change:value:before', (event) => event.preventDefault())

	field.focus()
	field.setRangeText('', 1, 2, 'end')
	field.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentForward' }))

	expect(field.value).toBe('abc')
	expect([field.selectionStart, field.selectionEnd]).toEqual([1, 1])
})

it('does not select a character normalized by the model', async () => {
	const ctrl = new TInput({ value: 'ac' })
	const field = document.createElement('input')

	await bind(field, ctrl)
	ctrl.events.on('change:value:before', (event) => {
		event.value = 'aBc'
	})

	field.focus()
	field.setRangeText('b', 1, 1, 'end')
	field.dispatchEvent(new InputEvent('input', { data: 'b', inputType: 'insertText' }))

	expect(field.value).toBe('aBc')
	expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2])
})

it.each(['email', 'text'])(
	'skips selection on %s when unsupported or focus moved',
	async (type) => {
		const ctrl = new TInput()
		const field = document.createElement('input')
		const button = document.body.appendChild(document.createElement('button'))

		field.type = type
		await bind(field, ctrl)
		ctrl.events.on('change:value:before', (event) => {
			if (type === 'text') button.focus()
			event.preventDefault()
		})

		const select = vi.spyOn(field, 'setSelectionRange')

		field.focus()
		field.value = 'user@example.com'
		field.dispatchEvent(new Event('input'))

		expect(field.value).toBe('')
		expect(select).not.toHaveBeenCalled()
		expect(document.activeElement).toBe(type === 'text' ? button : field)
	},
)

it('tracks the form in a shadow root connected after binding without exposing typed text', async () => {
	const host = document.createElement('div')
	const shadow = host.attachShadow({ mode: 'open' })
	const form = shadow.appendChild(document.createElement('form'))
	const field = document.createElement('input')
	const ctrl = new TInput()

	form.id = 'account'
	field.type = 'password'
	await bind(field, ctrl, shadow)

	document.body.append(host)
	field.setAttribute('form', form.id)
	field.value = 'typed'
	field.dispatchEvent(new Event('input'))

	form.reset()
	await frame()

	expect(field.value).toBe('typed')
	expect(field.defaultValue).toBe('')

	form.addEventListener('reset', () => {
		ctrl.value = 'loaded'
	})
	form.reset()
	await frame()

	expect(field.value).toBe('loaded')
	expect(field.defaultValue).toBe('')
})

it.each([true, false])(
	'stopping twice preserves a new binding (shared root: %s)',
	async (shared) => {
		const form = document.body.appendChild(document.createElement('form'))
		const field = form.appendChild(document.createElement('input'))

		if (shared) {
			const other = form.appendChild(document.createElement('input'))
			onTestFinished(watchFormReset(other, new TInput()))
		}

		const stop = watchFormReset(field, new TInput())

		stop()

		const stopCurrent = watchFormReset(field, new TInput({ value: 'current' }))
		onTestFinished(stopCurrent)

		stop()
		form.reset()
		await frame()

		expect(field.value).toBe('current')
	},
)

it('ignores canceled resets and fields unbound before the frame', async () => {
	const form = document.body.appendChild(document.createElement('form'))
	const first = document.createElement('textarea')
	const second = document.createElement('input')
	const ctrl = new TTextarea({ value: 'current' })
	const element = await bind(first, ctrl, form)

	await bind(second, new TInput({ value: 'second' }), form)

	form.addEventListener('reset', (event) => event.preventDefault(), { once: true })
	form.reset()
	first.value = 'draft'
	await frame()

	expect(first.value).toBe('draft')

	form.reset()
	element.element = null
	await frame()

	expect(first.value).toBe('')
	expect(second.value).toBe('second')
})
