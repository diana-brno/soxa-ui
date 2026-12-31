/** Detached documents have no window to supply their realm's DOMException constructor. */
function isDOMException(error: unknown): error is DOMException {
	return Object.prototype.toString.call(error) === '[object DOMException]'
}

/**
 * Finds the first matching element in the caller's document.
 * An empty or invalid selector has the same result as a missing target.
 */
export function resolveTargetElement(
	document: Document,
	selector: string | null | undefined,
): Element | null {
	return selector ? (queryTarget(document, selector) ?? null) : null
}

/** Invalid selectors cannot start matching after a DOM insertion. */
function queryTarget(document: Document, selector: string): Element | null | undefined {
	try {
		return document.querySelector(selector)
	} catch (error) {
		if (isDOMException(error) && error.name === 'SyntaxError') return undefined

		throw error
	}
}

type TListener = (target: Element | null) => void

type TSelection = {
	/** Undefined while subscribers have seen different hosts in the same mutation batch. */
	target: Element | null | undefined
	readonly listeners: Set<TListener>
	readonly id: string | null
}

type TUpdate = {
	readonly selection: TSelection
	readonly listeners: TListener[]
	readonly next: Element | null
}

const watches = new WeakMap<Document | Element, TTargetWatch>()

/** Shares subscriptions by observation scope and resolves each affected selector once. */
class TTargetWatch {
	private readonly _selections = new Map<string, TSelection>()
	private readonly _observer: MutationObserver

	constructor(
		private readonly _document: Document,
		private readonly _scope: Document | Element,
	) {
		const Observer = _document.defaultView?.MutationObserver ?? MutationObserver
		this._observer = new Observer((records) => this._refresh(records))
		this._observer.observe(_scope, { childList: true, subtree: _scope === _document })
	}

	subscribe(selector: string, initial: Element | null, listen: TListener): () => void {
		let selection = this._selections.get(selector)

		if (!selection) {
			// In quirks mode CSS ID matching can be case-insensitive.
			const id =
				this._document.compatMode === 'CSS1Compat' && /^#[a-zA-Z_][\w-]*$/.test(selector)
					? selector.slice(1)
					: null

			selection = { target: initial, listeners: new Set(), id }
			this._selections.set(selector, selection)
		} else if (selection.target !== initial) {
			// A second subscriber can arrive between insertion and observer delivery.
			selection.target = undefined
		}

		selection.listeners.add(listen)

		return () => {
			if (!selection.listeners.delete(listen) || selection.listeners.size) return

			this._selections.delete(selector)
			if (this._selections.size) return

			this._observer.disconnect()
			watches.delete(this._scope)
		}
	}

	private _refresh(records: MutationRecord[]): void {
		const added = records.some((record) => record.addedNodes.length > 0)
		const removed = records.some((record) => record.removedNodes.length > 0)

		// Resolve the batch before delivering it. A listener can mount or remove other layers.
		const updates: TUpdate[] = []

		for (const [selector, selection] of this._selections) {
			const current = selection.target

			// Moving a host within the document in one turn keeps its panel in place.
			if (current === null && !added) continue
			if (current && (!removed || this._document.contains(current))) continue

			// A missing ID can stay pending for a long time. Use the document's ID index.
			const next =
				selection.id === null
					? resolveTargetElement(this._document, selector)
					: this._document.getElementById(selection.id)

			if (current === next) continue

			selection.target = next
			updates.push({ selection, listeners: [...selection.listeners], next })
		}

		for (const { selection, listeners, next } of updates) {
			for (const listen of listeners) {
				if (selection.listeners.has(listen)) listen(next)
			}
		}
	}
}

/**
 * Captures the initial target and subscribes to later insertions, removals and
 * replacements. Only subsequent changes call the listener. Attribute changes
 * alone do not trigger a lookup. Empty and invalid selectors are inert.
 *
 * @returns The initial element or null, and an idempotent cleanup.
 */
export function watchTargetElement(
	document: Document,
	selector: string | null | undefined,
	listen: TListener,
): { readonly current: Element | null; readonly unsubscribe: () => void } {
	const current = selector ? queryTarget(document, selector) : undefined

	if (!selector || current === undefined) return { current: null, unsubscribe: () => {} }

	// The default destination only needs child-list changes directly under html.
	const scope = selector === 'body' ? (document.documentElement ?? document) : document
	let watch = watches.get(scope)

	if (!watch) {
		watch = new TTargetWatch(document, scope)
		watches.set(scope, watch)
	}

	let previous = current
	const unsubscribe = watch.subscribe(selector, current, (target) => {
		if (target === previous) return

		previous = target
		listen(target)
	})

	return { current, unsubscribe }
}
