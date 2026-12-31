import type { ITextInputControl } from '@soxa-ui/core'

type TField = HTMLInputElement | HTMLTextAreaElement

const fieldsByRoot = new WeakMap<Node, Map<TField, ITextInputControl>>()

/** Reset runs after event dispatch. Read the model after the application's reset handlers. */
function reset(event: Event): void {
	const form = event.target
	const root = event.currentTarget

	if (!(form instanceof HTMLFormElement) || !(root instanceof Node)) return

	requestAnimationFrame(() => {
		if (event.defaultPrevented) return

		fieldsByRoot.get(root)?.forEach((ctrl, field) => {
			if (field.form !== form) return

			const text = ctrl.value ?? ''

			if (field.value !== text) field.value = text
		})
	})
}

/**
 * Share a reset listener across fields, including those associated by form ID.
 * Keep typed text out of the default value, which is visible in the markup.
 */
export function watchFormReset(field: TField, ctrl: ITextInputControl): () => void {
	const root = field.isConnected ? field.getRootNode() : field.ownerDocument
	let fields = fieldsByRoot.get(root)

	if (!fields) {
		fields = new Map()
		fieldsByRoot.set(root, fields)
		root.addEventListener('reset', reset, true)
	}

	fields.set(field, ctrl)

	return () => {
		fields.delete(field)

		if (fields.size) return

		root.removeEventListener('reset', reset, true)
		fieldsByRoot.delete(root)
	}
}
