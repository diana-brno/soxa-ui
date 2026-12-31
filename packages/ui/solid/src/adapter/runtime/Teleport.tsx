/**
 * Teleport — аналог `<teleport :to>` Vue поверх `Portal`: цели нет — нет и
 * содержимого, `disabled` рисует на месте. Смена цели или `disabled` переносит
 * те же узлы. AGENTS.md (Solid), «Teleport».
 */

import {
	Show,
	children,
	createMemo,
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
import { TeleportPlacement } from './teleport-context'

export type TTeleportProps = {
	/** Селектор цели: `body`, `#layers`. */
	to: string | undefined
	/** Рисовать на месте, без портала. */
	disabled?: boolean
	children?: JSX.Element
}

export function Teleport(props: TTeleportProps): JSX.Element {
	// Publish placement in one write. Switching from contained to an existing
	// host must not briefly detach the panel's plugins.
	const [target, setTarget] = createSignal<Element | null | undefined>(null)
	const placed = createMemo(() => target() !== null)

	if (!isServer) {
		createRenderEffect(() => {
			if (props.disabled) {
				setTarget(undefined)
				return
			}

			onCleanup(watchTargetElement(document, props.to, setTarget))
		})
	}

	const owner = getOwner()
	let resolved: ChildrenReturn | undefined

	// Resolve lazily under the Teleport owner so switching hosts preserves inputs.
	// The provider lets the same nodes release their bindings while detached.
	const content = (): JSX.Element => {
		resolved ??= runWithOwner(owner, () =>
			children(() => (
				<TeleportPlacement.Provider value={placed}>
					{props.children}
				</TeleportPlacement.Provider>
			)),
		)

		return resolved?.()
	}

	return (
		<Show when={!props.disabled} fallback={content()}>
			<Show when={target()}>{(host) => <Portal mount={host()}>{content()}</Portal>}</Show>
		</Show>
	)
}
