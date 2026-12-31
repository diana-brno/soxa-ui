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
}

const watches = new WeakMap<Document, TTargetWatch>()

/** Shares one child-list observer per document and one lookup per affected selector. */
class TTargetWatch {
	private readonly _selections = new Map<string, TSelection>()
	private readonly _observer: MutationObserver

	constructor(private readonly _document: Document) {
		const Observer = _document.defaultView?.MutationObserver ?? MutationObserver
		this._observer = new Observer((records) => this._refresh(records))
		this._observer.observe(_document, { childList: true, subtree: true })
	}

	subscribe(selector: string, initial: Element | null, listen: TListener): () => void {
		let selection = this._selections.get(selector)

		if (!selection) {
			selection = { target: initial, listeners: new Set() }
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
			watches.delete(this._document)
		}
	}

	private _refresh(records: MutationRecord[]): void {
		const added = records.some((record) => record.addedNodes.length > 0)
		const removed = records.some((record) => record.removedNodes.length > 0)

		for (const [selector, selection] of this._selections) {
			const current = selection.target

			// Moving a host within the document in one turn keeps its panel in place.
			if (current === null && !added) continue
			if (current && (!removed || this._document.contains(current))) continue

			const next = resolveTargetElement(this._document, selector)
			if (current === next) continue

			selection.target = next
			for (const listen of selection.listeners) listen(next)
		}
	}
}

/**
 * Reports the current target synchronously, then follows insertion of a missing
 * host and removal or replacement of a resolved host. Attribute changes alone
 * do not trigger a lookup. Empty and invalid selectors never start an observer.
 *
 * @returns A cleanup that stops delivery and releases the last document observer.
 */
export function watchTargetElement(
	document: Document,
	selector: string | null | undefined,
	listen: TListener,
): () => void {
	const initial = selector ? queryTarget(document, selector) : undefined

	if (!selector || initial === undefined) {
		listen(null)
		return () => {}
	}

	let watch = watches.get(document)

	if (!watch) {
		watch = new TTargetWatch(document)
		watches.set(document, watch)
	}

	let previous = initial
	const stop = watch.subscribe(selector, initial, (target) => {
		if (target === previous) return

		previous = target
		listen(target)
	})

	try {
		listen(initial)
	} catch (error) {
		stop()
		throw error
	}

	return stop
}
