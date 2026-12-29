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
	if (!selector) return null

	try {
		return document.querySelector(selector)
	} catch (error) {
		if (isDOMException(error) && error.name === 'SyntaxError') return null

		throw error
	}
}
