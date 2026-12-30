<script lang="ts">
	import { DatePicker, Select } from '@soxa-ui/svelte'
	import type { ISelectProps, IDatePickerProps } from '@soxa-ui/core'

	const items = [
		{ text: 'Week', value: 'week' },
		{ text: 'Month', value: 'month' },
	]
	let period = $state<ISelectProps['value']>('week')
	let date = $state<IDatePickerProps['value']>('2026-11-14')
	let changes = $state(0)
	let mounted = $state(true)

	function update(value: ISelectProps['value']) {
		period = value
		changes++
	}
</script>

<button onclick={() => (mounted = !mounted)}>Toggle</button>
{#if mounted}
	<Select
		{items}
		aria_label="Period"
		value={period}
		onChangeValue={({ newValue }) => update(newValue)}
	/>
{/if}
<DatePicker
	value={date}
	onChangeValue={({ newValue }) => (date = newValue)}
	aria_label="Departure"
	timeZone="UTC"
/>
<output>{period}|{changes}|{date}</output>
