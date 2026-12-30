import { useIcons, useTheme } from '@soxa-ui/setup'
import * as material from '@soxa-ui/icons-material'
import oren from '@soxa-ui/theme-oren/setup'
import '@soxa-ui/theme-oren'
import '@soxa-ui/webc/select'
import '@soxa-ui/webc/date-picker'

useIcons(material)
useTheme(oren)

const toggle = document.querySelector('button')
const output = document.querySelector('output')
const picker = document.createElement('div', { is: 'so-date-picker' })
let period = 'week'
let changes = 0
let date = '2026-11-14'
let select

function render() {
	output.textContent = [period, changes, date].join('|')
}

function changed(event) {
	period = event.detail.newValue
	changes++
	render()
}

function mount() {
	select = document.createElement('div', { is: 'so-select' })
	select.aria_label = 'Period'
	select.items = [
		{ text: 'Week', value: 'week' },
		{ text: 'Month', value: 'month' },
	]
	select.value = period
	select.addEventListener('so:change:value', changed)
	toggle.after(select)
}

picker.aria_label = 'Departure'
picker.timeZone = 'UTC'
picker.value = date
picker.addEventListener('so:change:value', (event) => {
	date = event.detail.newValue
	render()
})
output.before(picker)
mount()
render()

toggle.addEventListener('click', () => {
	if (!select.isConnected) return mount()
	select.removeEventListener('so:change:value', changed)
	select.remove()
})
