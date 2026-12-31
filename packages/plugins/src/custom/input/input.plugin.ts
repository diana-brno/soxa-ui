import type { ITextInputControl } from '@soxa-ui/core'
import { TBasePlugin } from '../../base'
import type { IPluginContext } from '../../base'
import { TElementPlugin } from '../element'
import { fieldOf } from './field'
import { watchFormReset } from './form-reset'
import type { TInputPluginEvents } from './types'

export class TInputPlugin extends TBasePlugin<any, TInputPluginEvents> {
	private _input: HTMLInputElement | HTMLTextAreaElement | null = null
	private _instance: ITextInputControl | null = null
	private _stopReset?: () => void
	private _backward = false
	private _onInput = this._handleInput.bind(this)

	override install(ctx: IPluginContext): void {
		super.install(ctx)

		const elementPlugin = ctx.get(TElementPlugin)

		elementPlugin?.events.on('ready', () => {
			const el = elementPlugin.element

			if (!el || !this._instance) return

			const input = fieldOf(el)

			if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) return

			this._input = input
			this._stopReset = watchFormReset(input, this._instance)

			// Save native text before parent controls react and render the field again.
			input.addEventListener('beforeinput', this._onBeforeInput, true)
			input.addEventListener('input', this._onInput, true)
		})

		elementPlugin?.events.on('removed', () => {
			this._removeInputListener()
			this._input = null
		})

		this._instance = ctx.getInstance<ITextInputControl>()
	}

	override destroy(): void {
		this._removeInputListener()
		this._input = null
		this._instance = null
		super.destroy()
	}

	/** The browser collapses a replaced selection before input fires. */
	private readonly _onBeforeInput = (): void => {
		this._backward = this._input?.selectionDirection === 'backward'
	}

	private _handleInput(event: Event): void {
		const input = this._input
		const instance = this._instance
		const backward = this._backward

		this._backward = false

		if (!instance || !input) return

		if (instance.readonly || instance.disabled) {
			event.preventDefault()
			return
		}

		const previous = instance.value

		instance.value = input.value

		// A veto leaves the model unchanged, so there may be no render to undo the edit.
		const text = instance.value ?? ''

		if (input.value === text) return

		// The suffix after the caret is unchanged by an insertion or replacement.
		const caret = input.selectionStart
		const suffix = caret === null ? 0 : input.value.length - caret

		input.value = text

		if (caret === null || !input.matches(':focus')) return

		const end = Math.max(0, text.length - suffix)
		const inserted =
			event instanceof InputEvent && instance.value === previous ? event.data : null
		const start = inserted ? Math.max(0, caret - inserted.length) : end

		input.setSelectionRange(Math.min(start, end), end, backward ? 'backward' : 'forward')
	}

	private _removeInputListener(): void {
		this._stopReset?.()
		this._stopReset = undefined

		if (this._input) {
			this._backward = false
			this._input.removeEventListener('beforeinput', this._onBeforeInput, true)
			this._input.removeEventListener('input', this._onInput, true)
		}
	}
}
