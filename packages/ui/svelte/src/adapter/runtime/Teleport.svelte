<script lang="ts">
	import { getAllContexts, mount, unmount, untrack } from 'svelte'
	import { watchTargetElement } from '@soxa-ui/plugins'
	import { TELEPORT_PLACEMENT } from './teleport-context'
	// Keep the self-import distinct from the component name emitted by svelte-package.
	import TeleportContent from './Teleport.svelte'
	import type { TTeleportProps } from './types'

	const props: TTeleportProps = $props()

	/** Фаза только растёт: нет → на месте → в обёртке. */
	type TPhase = 'none' | 'placed' | 'wrapped'

	let target = $state.raw<Element | null>(null)

	// Keep the declaration site's contexts and expose placement to the retained root.
	const context = new Map(getAllContexts())
	context.set(TELEPORT_PLACEMENT, () => props.disabled || target !== null)

	$effect.pre(() => {
		const selector = props.disabled ? undefined : props.to

		return watchTargetElement(document, selector, (element) => {
			target = element
		})
	})

	// Первая отрисовка одна на сервере и в браузере
	let phase: TPhase = $state(untrack(() => props.disabled) ? 'placed' : 'none')

	/** Одна на всё монтирование, заводится в браузере, когда впервые нужна. */
	let wrapper: HTMLDivElement | null = null

	function wrapperNode(): HTMLDivElement {
		if (!wrapper) {
			wrapper = document.createElement('div')
			wrapper.style.display = 'contents'
		}

		return wrapper
	}

	/** Вынуть обёртку из `parent`, если она ещё там. */
	function takeFrom(parent: Element): void {
		if (wrapper && wrapper.parentNode === parent) wrapper.remove()
	}

	// До отрисовки: содержимое на месте уходит раньше, чем смонтируется корень
	$effect.pre(() => {
		if (phase === 'wrapped') return

		const { disabled } = props

		if (phase === 'placed' ? !disabled : disabled || target !== null) {
			phase = 'wrapped'
		}
	})

	// С `disabled` обёртку держит узел места; цели нет — она вне документа
	$effect(() => {
		if (phase !== 'wrapped' || props.disabled) return

		const host = target
		if (!host) return

		host.appendChild(wrapperNode())

		return () => takeFrom(host)
	})

	// Корень — в обёртку, один раз (заново — на смену `children`): тот же
	// Teleport, выключенный с первой отрисовки, рисует содержимое на месте
	$effect(() => {
		if (phase !== 'wrapped') return

		const content = mount(TeleportContent, {
			target: wrapperNode(),
			props: { to: undefined, disabled: true, children: props.children },
			context,
		})

		return () => {
			void unmount(content)
		}
	})

	/** Узел места: обёртку — в него, при снятии — вон. */
	function place(node: Element): () => void {
		node.appendChild(wrapperNode())

		return () => takeFrom(node)
	}
</script>

<!--
	Портал, как `<teleport :to>` у Vue: содержимое — отдельный корень (`mount`)
	в обёртке `display: contents`, а Teleport двигает саму обёртку — в цель, в
	узел места или вон из документа, — и набранное в панели остаётся.
	AGENTS.md (Svelte), «Teleport».
-->
{#if phase === 'placed'}
	{@render props.children?.()}
{:else if phase === 'wrapped' && props.disabled}
	<div style="display: contents" {@attach place}></div>
{/if}
