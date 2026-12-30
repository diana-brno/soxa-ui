import { Component } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { TDatePickerComponent, TSelectComponent } from '@soxa-ui/angular'

@Component({
	selector: 'app-root',
	imports: [FormsModule, TDatePickerComponent, TSelectComponent],
	template: `
		<button (click)="mounted = !mounted">Toggle</button>
		@if (mounted) {
			<div
				so-select
				aria_label="Period"
				[items]="items"
				[(ngModel)]="period"
				(ngModelChange)="changes = changes + 1"
			></div>
		}
		<div so-date-picker aria_label="Departure" timeZone="UTC" [(ngModel)]="date"></div>
		<output>{{ period }}|{{ changes }}|{{ date }}</output>
	`,
})
export class App {
	readonly items = [
		{ text: 'Week', value: 'week' },
		{ text: 'Month', value: 'month' },
	]
	mounted = true
	period = 'week'
	date = '2026-11-14'
	changes = 0
}
