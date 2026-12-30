import { createSignal, Show } from 'solid-js'
import { DatePicker, Select } from '@soxa-ui/solid'
import type { ISelectProps, IDatePickerProps } from '@soxa-ui/core'

const items = [
	{ text: 'Week', value: 'week' },
	{ text: 'Month', value: 'month' },
]

export function App() {
	const [period, setPeriod] = createSignal<ISelectProps['value']>('week')
	const [date, setDate] = createSignal<IDatePickerProps['value']>('2026-11-14')
	const [changes, setChanges] = createSignal(0)
	const [mounted, setMounted] = createSignal(true)

	return (
		<>
			<button onClick={() => setMounted(!mounted())}>Toggle</button>
			<Show when={mounted()}>
				<Select
					items={items}
					aria_label="Period"
					value={period()}
					onChangeValue={({ newValue }) => {
						setPeriod(newValue)
						setChanges((n) => n + 1)
					}}
				/>
			</Show>
			<DatePicker
				value={date()}
				onChangeValue={({ newValue }) => setDate(newValue)}
				aria_label="Departure"
				timeZone="UTC"
			/>
			<output>
				{String(period())}|{changes()}|{String(date())}
			</output>
		</>
	)
}
