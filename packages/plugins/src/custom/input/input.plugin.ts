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
	private _selection?: [number, number, 'forward' | 'backward' | 'none']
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

	/** Capture the original range before the browser collapses it during an edit. */
	private readonly _onBeforeInput = (): void => {
		const input = this._input

		if (!input) return

		const { selectionStart, selectionEnd, selectionDirection } = input

		this._selection =
			selectionStart === null || selectionEnd === null
				? undefined
				: [selectionStart, selectionEnd, selectionDirection ?? 'none']
	}

	private _handleInput(event: Event): void {
		const input = this._input
		const instance = this._instance
		const selection = this._selection

		this._selection = undefined

		if (!instance || !input) return

		if (instance.readonly || instance.disabled) {
			event.preventDefault()
			return
		}

		// A synchronous adapter can write normalized text and move the caret in the setter.
		const raw = input.value
		const caret = input.selectionStart
		const previous = instance.value

		instance.value = raw

		const text = instance.value ?? ''

		if (raw === text) return

		// A veto leaves the model unchanged, so there may be no render to undo the edit.
		if (input.value !== text) input.value = text

		if (caret === null || !input.matches(':focus')) return

		const rejected = instance.value === previous

		if (rejected && selection) {
			input.setSelectionRange(...selection)
			return
		}

		// Without beforeinput, a forward deletion leaves the caret before the removed text.
		const edit = rejected && event instanceof InputEvent ? event : null
		const suffix = raw.length - caret
		const end = edit?.inputType.endsWith('Forward') ? caret : Math.max(0, text.length - suffix)
		const start = edit?.data ? Math.max(0, caret - edit.data.length) : end

		input.setSelectionRange(Math.min(start, end), end)
	}

	private _removeInputListener(): void {
		this._stopReset?.()
		this._stopReset = undefined

		if (this._input) {
			this._selection = undefined
			this._input.removeEventListener('beforeinput', this._onBeforeInput, true)
			this._input.removeEventListener('input', this._onInput, true)
		}
	}
}
