/**
 * Teleport — аналог `<teleport :to>` Vue поверх `Portal`: цели нет — нет и
 * содержимого, `disabled` рисует на месте. Смена цели или `disabled` переносит
 * те же узлы. AGENTS.md (Solid), «Teleport».
 */

import {
	Show,
	children,
	createRenderEffect,
	createSignal,
	getOwner,
	onCleanup,
	runWithOwner,
	type ChildrenReturn,
	type JSX,
} from 'solid-js'
import { Portal, isServer } from 'solid-js/web'
import { watchTargetElement } from '@soxa-ui/plugins'

export type TTeleportProps = {
	/** Селектор цели: `body`, `#layers`. */
	to: string | undefined
	/** Рисовать на месте, без портала. */
	disabled?: boolean
	children?: JSX.Element
}

export function Teleport(props: TTeleportProps): JSX.Element {
	// Undefined means inline, null means absent. A direct move never crosses the absent state.
	const [target, setTarget] = createSignal<Element | null | undefined>(
		props.disabled ? undefined : null,
	)

	if (!isServer) {
		createRenderEffect(() => {
			if (props.disabled) {
				setTarget(undefined)
				return
			}

			const watch = watchTargetElement(document, props.to, setTarget)
			onCleanup(watch.unsubscribe)
			setTarget(watch.current)
		})
	}

	// The outer Show owns the memo. Losing the destination disposes all nested
	// components, while changing between two destinations keeps the same nodes.
	function Placed(): JSX.Element {
		const owner = getOwner()
		let resolved: ChildrenReturn | undefined

		// Defer the first read until Portal has entered its hydration context.
		const content = (): JSX.Element => {
			resolved ??= runWithOwner(owner, () => children(() => props.children))

			return resolved?.()
		}

		return (
			<Show when={target()} fallback={content()}>
				{(host) => <Portal mount={host()}>{content()}</Portal>}
			</Show>
		)
	}

	return (
		<Show when={target() !== null}>
			<Placed />
		</Show>
	)
}
