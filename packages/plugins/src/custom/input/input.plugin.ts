import type { ITextInputControl } from '@soxa-ui/core'
import { TBasePlugin } from '../../base'
import type { IPluginContext } from '../../base'
import { TElementPlugin } from '../element'
import { fieldOf } from './field'
import type { TInputPluginEvents } from './types'

type TSelection = {
	event: Event
	text: string
	range: Parameters<HTMLInputElement['setSelectionRange']>
}

export class TInputPlugin extends TBasePlugin<any, TInputPluginEvents> {
	private _input: HTMLInputElement | HTMLTextAreaElement | null = null
	private _instance: ITextInputControl | null = null
	private _selection?: TSelection
	private _expiry?: ReturnType<typeof setTimeout>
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
			input.addEventListener('blur', this._clearSelection)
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
	private readonly _onBeforeInput = (event: Event): void => {
		this._clearSelection()

		const input = this._input

		if (!input || event.defaultPrevented) return

		const { selectionStart, selectionEnd, selectionDirection } = input

		if (selectionStart === null || selectionEnd === null) return

		this._selection = {
			event,
			text: input.value,
			range: [selectionStart, selectionEnd, selectionDirection ?? 'none'],
		}

		// A canceled or ineffective edit may never fire input. A microtask can run between the events.
		this._expiry = setTimeout(this._clearSelection, 0)
	}

	private readonly _clearSelection = (): void => {
		if (this._expiry !== undefined) clearTimeout(this._expiry)

		this._expiry = undefined
		this._selection = undefined
	}

	private _handleInput(event: Event): void {
		const instance = this._instance
		const input = this._input
		const selection = this._selection

		this._clearSelection()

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

		if (!selection || selection.event.defaultPrevented || selection.text !== text) return
		if (instance.value !== previous || this._input !== input) return

		// Setting a selection can reclaim focus after a veto handler moved it elsewhere.
		const root = input.getRootNode()

		if ('activeElement' in root && root.activeElement === input) {
			input.setSelectionRange(...selection.range)
		}
	}

	private _removeInputListener(): void {
		if (this._input) {
			this._clearSelection()
			this._input.removeEventListener('blur', this._clearSelection)
			this._input.removeEventListener('beforeinput', this._onBeforeInput, true)
			this._input.removeEventListener('input', this._onInput, true)
		}
	}
}
