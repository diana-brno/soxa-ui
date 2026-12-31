<script lang="ts">
	import { getAllContexts, mount, unmount, untrack } from 'svelte'
	import { watchTargetElement } from '@soxa-ui/plugins'
	// Keep the self-import distinct from the component name emitted by svelte-package.
	import TeleportContent from './Teleport.svelte'
	import type { TTeleportProps } from './types'

	const props: TTeleportProps = $props()

	/** Фаза только растёт: нет → на месте → в обёртке. */
	type TPhase = 'none' | 'placed' | 'wrapped'

	let target = $state.raw<Element | null>(null)

	const context = getAllContexts()
	const placed = $derived(props.disabled || target !== null)

	$effect.pre(() => {
		const selector = props.disabled ? undefined : props.to
		const watch = watchTargetElement(document, selector, (element) => {
			target = element
		})

		target = watch.current

		return watch.unsubscribe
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

	// Depend only on placement here. Moving between two hosts keeps the mounted
	// tree, while losing the destination releases all nested attachments.
	$effect(() => {
		if (phase !== 'wrapped' || !placed) return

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
	The wrapper moves between the target and the inline placeholder.
	Without either destination the portal content is unmounted.
-->
{#if phase === 'placed'}
	{@render props.children?.()}
{:else if phase === 'wrapped' && props.disabled}
	<div style="display: contents" {@attach place}></div>
{/if}
