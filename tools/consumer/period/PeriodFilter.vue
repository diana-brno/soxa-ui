<script setup lang="ts">
import { computed, ref } from 'vue'
import { Select, DatePicker } from '@soxa-ui/vue'
import type { ISelectProps, IDatePickerProps } from '@soxa-ui/core'

const items = [
	{ text: 'Week', value: 'week' },
	{ text: 'Month', value: 'month' },
]
const period = ref<ISelectProps['value']>('week')
const date = ref<IDatePickerProps['value']>('2026-11-14')
const changes = ref(0)
const mounted = ref(true)

// The chart can consume these rows without depending on the Select controller.
const data = [
	{ day: 1, value: 8 },
	{ day: 7, value: 13 },
	{ day: 14, value: 21 },
]
const rows = computed(() => data.filter((row) => row.day <= (period.value === 'week' ? 7 : 30)))
</script>

<template>
	<button @click="mounted = !mounted">Toggle</button>
	<Select
		v-if="mounted"
		v-model:value="period"
		:items="items"
		aria_label="Period"
		@change:value="changes++"
	/>
	<DatePicker v-model:value="date" aria_label="Departure" timeZone="UTC" />
	<output>{{ period }}|{{ changes }}|{{ date }}</output>
	<pre>{{ rows.map((row) => row.value).join(',') }}</pre>
</template>
