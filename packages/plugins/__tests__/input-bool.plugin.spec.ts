// @vitest-environment jsdom
import { afterEach, expect, it, onTestFinished } from 'vitest'
import { TCheckBox, TSwitch } from '@soxa-ui/core'
import { TElementPlugin, TInputBoolPlugin, TPluginBundle } from '../src'

afterEach(() => {
	document.body.replaceChildren()
})

function bind(ctrl: TCheckBox | TSwitch) {
	const bundle = new TPluginBundle(ctrl).use(TElementPlugin).use(TInputBoolPlugin)
	const element = bundle.get(TElementPlugin)

	if (!element) throw new Error('Missing element plugin')

	onTestFinished(() => bundle.destroy())

	const root = document.createElement('span')
	const input = document.createElement('input')

	input.type = 'checkbox'
	input.checked = ctrl.value === true
	root.append(input)
	element.element = root

	const form = document.body.appendChild(document.createElement('form'))

	form.append(root)

	return { input, form }
}

it.each([true, false])('keeps the accepted state across native reset (initial %s)', (value) => {
	const ctrl = new TCheckBox({ value })
	const { input, form } = bind(ctrl)
	const plain = form.appendChild(document.createElement('input'))

	plain.value = 'edited'
	input.click()

	expect(ctrl.value).toBe(!value)
	expect(input.checked).toBe(!value)

	form.reset()

	expect(input.checked).toBe(!value)
	expect(ctrl.value).toBe(!value)
	expect(plain.value).toBe('')

	input.click()

	expect(input.checked).toBe(value)
	expect(ctrl.value).toBe(value)
})

it('allows the application to choose the reset value of a switch', () => {
	const ctrl = new TSwitch()
	const { input, form } = bind(ctrl)

	form.addEventListener('reset', () => {
		ctrl.value = true
	})
	form.reset()

	expect(ctrl.value).toBe(true)
	expect(input.checked).toBe(true)
})

it('keeps the last accepted value after a veto and preserves indeterminate', () => {
	const ctrl = new TCheckBox({ value: true })
	const { input, form } = bind(ctrl)

	ctrl.events.on('change:value:before', (event) => event.preventDefault())
	input.click()

	ctrl.indeterminate = true
	input.indeterminate = true
	form.reset()

	expect(ctrl.value).toBe(true)
	expect(input.checked).toBe(true)
	expect(input.indeterminate).toBe(true)
})
