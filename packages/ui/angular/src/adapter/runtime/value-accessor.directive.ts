import {
	Directive,
	ElementRef,
	EventEmitter,
	forwardRef,
	inject,
	Injector,
	type OnDestroy,
} from '@angular/core'
import { NG_VALUE_ACCESSOR, NgModel, type ControlValueAccessor } from '@angular/forms'
import type { TBinding } from './useAdapter'

const initializing = new WeakSet<ValueAccessorDirective>()

/** Whether the directive is applying the form's initial inputs. */
export function isFormInitializing(accessor: ValueAccessorDirective | null): boolean {
	return accessor !== null && initializing.has(accessor)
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
	private readonly _injector = inject(Injector)
	private _binding?: Pick<TBinding, 'syncInputs' | 'syncEvents' | 'resetInputs'>
	private _pending: Record<string, unknown> = {}
	private _initialModel?: { value: unknown }
	private _writing = 0
	private _onChange?: (value: unknown) => void
	private _onTouched = () => {}
	private _stop?: () => void

	/** The latest form inputs waiting for the component binding. */
	initialInputs(): Record<string, unknown> {
		return this._pending
	}

	connect(binding: Pick<TBinding, 'syncInputs' | 'syncEvents' | 'resetInputs'>): void {
		this._binding = binding

		this._flush(true)
		this._listen()
	}

	writeValue(value: unknown): void {
		if (!this._onChange) {
			// NgModel injects this accessor, so resolve it only when Forms starts writing.
			const model = this._injector.get(NgModel, null, { self: true })

			// Its new FormControl carries a placeholder. The bound input arrives after
			// registration, and other control writes can arrive in between.
			if (model) {
				this._initialModel = { value: model.model }
				return
			}
		}

		const model = this._initialModel
		const initial = model !== undefined && Object.is(value, model.value)
		if (initial) this._initialModel = undefined

		this._pending['value'] = value ?? undefined
		this._flush(!this._onChange || initial)
	}

	setDisabledState(disabled: boolean): void {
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

	/** Consume each pending input once, before a setter can trigger another form write. */
	private _flush(initial: boolean): void {
		if (!this._binding) return

		const inputs = this._pending
		if (Object.keys(inputs).length === 0) return

		this._pending = {}
		this._writing++
		if (initial) initializing.add(this)

		try {
			// A form reset is an explicit command even when no value was previously bound.
			// Sending undefined through the input delta as well would reset the same line twice.
			if (Object.hasOwn(inputs, 'value') && inputs['value'] === undefined) {
				this._binding.resetInputs(['value'])

				if (Object.hasOwn(inputs, 'disabled')) {
					this._binding.syncInputs({ disabled: inputs['disabled'] })
				}
			} else {
				this._binding.syncInputs(inputs)
			}
		} finally {
			this._writing--
			if (initial && this._writing === 0) initializing.delete(this)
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
