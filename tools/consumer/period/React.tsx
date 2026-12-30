'use client'

import { useState } from 'react'
import { DatePicker, Select } from '@soxa-ui/react'
import type { ISelectProps, IDatePickerProps } from '@soxa-ui/core'

const items = [
	{ text: 'Week', value: 'week' },
	{ text: 'Month', value: 'month' },
]

export function App() {
	const [period, setPeriod] = useState<ISelectProps['value']>('week')
	const [date, setDate] = useState<IDatePickerProps['value']>('2026-11-14')
	const [changes, setChanges] = useState(0)
	const [mounted, setMounted] = useState(true)

	return (
		<>
			<button onClick={() => setMounted(!mounted)}>Toggle</button>
			{mounted && (
				<Select
					items={items}
					aria_label="Period"
					value={period}
					onChangeValue={({ newValue }) => {
						setPeriod(newValue)
						setChanges((n) => n + 1)
					}}
				/>
			)}
			<DatePicker
				value={date}
				onChangeValue={({ newValue }) => setDate(newValue)}
				aria_label="Departure"
				timeZone="UTC"
			/>
			<output>
				{String(period)}|{changes}|{String(date)}
			</output>
		</>
	)
}
