import {
	Directive,
	ElementRef,
	EventEmitter,
	forwardRef,
	inject,
	Injector,
	type OnDestroy,
} from '@angular/core'
import { NG_VALUE_ACCESSOR, NgControl, type ControlValueAccessor } from '@angular/forms'
import type { TBinding } from './useAdapter'

type TFormInputs = { value?: unknown; disabled?: boolean }
type TFormWrite = { inputs: TFormInputs; silent: boolean }

const NO_MODEL = Symbol('No pending ngModel input')
const initializing = new WeakSet<ValueAccessorDirective>()

/** Whether the directive is applying an initial form write. */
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
	private _pending: TFormInputs = {}
	private _writes?: TFormWrite[]
	private _pendingModel: unknown = NO_MODEL
	private _onChange?: (value: unknown) => void
	private _onTouched?: () => void
	private _stop?: () => void

	/** Pending form writes queued before `connect()` attaches the binding. */
	initialInputs(): Record<string, unknown> {
		return this._pending
	}

	connect(binding: Pick<TBinding, 'syncInputs' | 'syncEvents' | 'resetInputs'>): void {
		this._binding = binding

		const pending = this._pending
		this._pending = {}

		// Only NgModel exposes both ngModel and ngModelOptions. Resolving the
		// common token keeps template-driven forms out of standalone controls.
		const control = this._injector.get(NgControl, null, { self: true })

		if (control && 'model' in control && 'options' in control) {
			this._pendingModel = control.model

			if (pending.value === undefined) delete pending.value
		}

		if ('value' in pending || 'disabled' in pending) this._write(pending, true)

		this._listen()
	}

	writeValue(value: unknown): void {
		// An existing named control can supply a real value during registration.
		if (value === null && !this._onChange && this._pendingModel !== NO_MODEL) return

		// Only the first write after registration can be the initial template input.
		const initial = !this._onChange || Object.is(value, this._pendingModel)
		if (this._onChange) this._pendingModel = NO_MODEL

		this._write({ value: value ?? undefined }, initial)
	}

	setDisabledState(disabled: boolean): void {
		this._write({ disabled }, !this._onChange)
	}

	registerOnChange(fn: (value: unknown) => void): void {
		this._onChange = fn
		this._listen()
	}

	registerOnTouched(fn: () => void): void {
		this._onTouched = fn
		this._listen()
	}

	/** Moving focus between elements inside the host does not finish the interaction. */
	private _blur(event: FocusEvent): void {
		const next = event.relatedTarget

		if (next instanceof Node && this._host.contains(next)) return

		this._onTouched?.()
	}

	ngOnDestroy(): void {
		this._stop?.()
	}

	private _write(inputs: TFormInputs, silent: boolean): void {
		if (!this._binding) {
			Object.assign(this._pending, inputs)
			return
		}

		// Only inputs received before connection can be merged. A setter can
		// issue multiple commands that must run in order after the current write.
		const command = { inputs, silent }
		if (this._writes) {
			this._writes.push(command)
			return
		}

		this._writes = [command]

		try {
			for (const { inputs: next, silent: initializingWrite } of this._writes) {
				if (initializingWrite) initializing.add(this)
				else initializing.delete(this)

				if ('value' in next && next.value === undefined) {
					this._binding.resetInputs(['value'])

					if ('disabled' in next) this._binding.syncInputs({ disabled: next.disabled })
				} else {
					this._binding.syncInputs(next)
				}
			}
		} finally {
			initializing.delete(this)
			this._writes = undefined
		}
	}

	private _listen(): void {
		if (!this._binding || this._stop || (!this._onChange && !this._onTouched)) return

		const emitter = new EventEmitter<unknown>()
		const subscription = emitter.subscribe((value: unknown) => {
			if (!this._writes) this._onChange?.(value)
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
