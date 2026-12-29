import {
	Directive,
	ElementRef,
	EventEmitter,
	forwardRef,
	inject,
	type OnDestroy,
} from '@angular/core'
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms'
import type { TBinding } from './useAdapter'

const initializing = new WeakMap<ValueAccessorDirective, number>()

/** Whether the directive is applying initial form writes before `registerOnChange`. */
export function isFormInitializing(accessor: ValueAccessorDirective | null): boolean {
	return accessor !== null && (initializing.get(accessor) ?? 0) > 0
}

/** One forms bridge for every descriptor with a writable value model. */
@Directive({
	providers: [
		{
			provide: NG_VALUE_ACCESSOR,
			useExisting: forwardRef(() => ValueAccessorDirective),
			multi: true,
		},
	],
})
export class ValueAccessorDirective implements ControlValueAccessor, OnDestroy {
	private readonly _host = inject<ElementRef<Element>>(ElementRef).nativeElement
	private _binding?: Pick<TBinding, 'syncInputs' | 'syncEvents' | 'resetInputs'>
	private _pending: Record<string, unknown> = {}
	private _disabledVersion = 0
	private _writing = 0
	private _onChange?: (value: unknown) => void
	private _onTouched = () => {}
	private _stop?: () => void

	/** Pending form writes queued before `connect()` attaches the binding. */
	initialInputs(): Record<string, unknown> {
		return this._pending
	}

	connect(binding: Pick<TBinding, 'syncInputs' | 'syncEvents' | 'resetInputs'>): void {
		this._binding = binding

		this._flush(true)
		this._listen()
	}

	writeValue(value: unknown): void {
		// null is Angular's reset sentinel; undefined resets the descriptor to its default.
		this._pending['value'] = value ?? undefined
		this._flush(!this._onChange)
	}

	setDisabledState(disabled: boolean): void {
		this._disabledVersion++
		this._pending['disabled'] = disabled
		this._flush(!this._onChange)
	}

	registerOnChange(fn: (value: unknown) => void): void {
		this._onChange = fn
		this._listen()
	}

	registerOnTouched(fn: () => void): void {
		this._onTouched = fn
	}

	/** Moving focus between elements inside the host does not finish the interaction. */
	private _blur(event: FocusEvent): void {
		const next = event.relatedTarget

		if (next instanceof Node && this._host.contains(next)) return

		this._onTouched()
	}

	ngOnDestroy(): void {
		this._stop?.()
	}

	/** Consumes each pending input once, before a setter can trigger another form write. */
	private _flush(initial: boolean): void {
		if (!this._binding) return

		const inputs = this._pending
		if (Object.keys(inputs).length === 0) return

		this._pending = {}
		this._writing++
		if (initial) initializing.set(this, (initializing.get(this) ?? 0) + 1)

		try {
			// A form reset is an explicit command even when no value was previously bound.
			// Sending undefined through the input delta as well would reset the same line twice.
			if (Object.hasOwn(inputs, 'value') && inputs['value'] === undefined) {
				const disabledVersion = this._disabledVersion

				this._binding.resetInputs(['value'])

				// Skip the queued disabled value if a nested write superseded it during the reset.
				if (
					Object.hasOwn(inputs, 'disabled') &&
					this._disabledVersion === disabledVersion
				) {
					this._binding.syncInputs({ disabled: inputs['disabled'] })
				}
			} else {
				this._binding.syncInputs(inputs)
			}
		} finally {
			this._writing--

			if (initial) {
				const depth = (initializing.get(this) ?? 1) - 1

				if (depth > 0) initializing.set(this, depth)
				else initializing.delete(this)
			}
		}
	}

	private _listen(): void {
		if (!this._binding || !this._onChange || this._stop) return

		const emitter = new EventEmitter<unknown>()
		const subscription = emitter.subscribe((value: unknown) => {
			if (!this._writing) this._onChange?.(value)
		})
		const blur = new EventEmitter<unknown>()
		const blurSubscription = blur.subscribe((event: unknown) => {
			if (event instanceof FocusEvent) this._blur(event)
		})
		const stop = this._binding.syncEvents((name) => {
			if (name === 'valueChange') return emitter
			if (name === 'soActionBlur') return blur
			return undefined
		})

		this._stop = () => {
			stop()
			subscription.unsubscribe()
			blurSubscription.unsubscribe()
		}
	}
}
