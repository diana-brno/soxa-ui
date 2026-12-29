/**
 * Finds the first matching element in the caller's document.
 * An empty or invalid selector has the same result as a missing target.
 */
export function resolveTargetElement(
	document: Document,
	selector: string | null | undefined,
): Element | null {
	if (!selector) return null

	try {
		return document.querySelector(selector)
	} catch (error) {
		// A document in another window has its own DOMException constructor.
		const Exception = document.defaultView?.DOMException ?? DOMException

		if (error instanceof Exception && error.name === 'SyntaxError') return null

		throw error
	}
}
