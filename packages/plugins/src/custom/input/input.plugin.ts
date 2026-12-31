import type { ITextInputControl } from '@soxa-ui/core'
import { TBasePlugin } from '../../base'
import type { IPluginContext } from '../../base'
import { TElementPlugin } from '../element'
import { fieldOf } from './field'
import type { TInputPluginEvents } from './types'

type TSelection = Parameters<HTMLInputElement['setSelectionRange']>

export class TInputPlugin extends TBasePlugin<any, TInputPluginEvents> {
	private _input: HTMLInputElement | HTMLTextAreaElement | null = null
	private _instance: ITextInputControl | null = null
	private _selection?: TSelection
	private _onInput = this._handleInput.bind(this)

	override install(ctx: IPluginContext): void {
		super.install(ctx)

		const elementPlugin = ctx.get(TElementPlugin)

		elementPlugin?.events.on('ready', () => {
			const el = elementPlugin.element
			if (!el) return

			// Поле текста — `<input>` у Input, `<textarea>` у Textarea
			const input = fieldOf(el)
			if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) return

			this._input = input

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

	/** A rejected replacement must restore the selection the browser has already collapsed. */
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
		const instance = this._instance
		const input = this._input
		const selection = this._selection

		this._selection = undefined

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

		input.value = text

		if (selection && instance.value === previous) {
			input.setSelectionRange(...selection)
		}
	}

	private _removeInputListener(): void {
		if (this._input) {
			this._selection = undefined
			this._input.removeEventListener('beforeinput', this._onBeforeInput, true)
			this._input.removeEventListener('input', this._onInput, true)
		}
	}
}
