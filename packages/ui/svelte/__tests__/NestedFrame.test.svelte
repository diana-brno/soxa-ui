<script lang="ts">
	import { Button, Frame } from '@soxa-ui/svelte'

	let { contained, onBundleCreate, attach }: {
		contained: boolean
		attach: (node: Element) => () => void
		onBundleCreate: (bundle: unknown) => void
	} = $props()
</script>

<Frame visible target="#outer">
	<Frame visible {contained} {onBundleCreate}>
		<Button {@attach attach} />
	</Frame>
</Frame>
