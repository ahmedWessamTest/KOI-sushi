import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { OrdersService } from '../../../../../../core/services/g-orders/orders.service';

const EGYPTIAN_MOBILE_REGEX = /^01[0125]\d{8}$/;
const EGYPTIAN_MOBILE_PREFIX_REGEX = /^(0|01|01[0125]\d{0,8})$/;

@Component({
  selector: 'app-delivery-phone-input',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule, ButtonModule, TooltipModule],
  templateUrl: './delivery-phone-input.component.html',
  styleUrl: './delivery-phone-input.component.scss',
})
export class DeliveryPhoneInputComponent implements OnChanges {
  @Input({ required: true }) orderId!: number | string;
  @Input({ required: true }) status!: string;
  @Input() deliveryPhone: string | null | undefined = null;
  @Input() disabled = false;
  @Input() toastKey = 'orderStatusMessage';

  @Output() deliveryPhoneChange = new EventEmitter<string | null>();
  @Output() statusChange = new EventEmitter<string>();
  @Output() updated = new EventEmitter<{ delivery_phone: string; status: string }>();
  @Output() updateError = new EventEmitter<unknown>();

  phoneValue = '';
  committedPhone: string | null = null;
  isSaving = false;
  touched = false;
  blurred = false;
  submitted = false;

  private ordersService = inject(OrdersService);
  private messageService = inject(MessageService, { optional: true });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['deliveryPhone'] && !this.isSaving) {
      const incoming = this.sanitize(this.deliveryPhone ?? '');
      this.committedPhone = incoming || null;
      this.phoneValue = incoming;
      this.touched = false;
      this.blurred = false;
      this.submitted = false;
    }
  }

  get isDirty(): boolean {
    return this.sanitize(this.phoneValue) !== (this.committedPhone ?? '');
  }

  get isValid(): boolean {
    return this.isValidEgyptianPhone(this.sanitize(this.phoneValue));
  }

  get validationError(): string | null {
    const value = this.sanitize(this.phoneValue);
    if (!this.touched && !this.submitted) {
      return null;
    }
    if (!value) {
      return this.submitted ? 'Delivery phone is required' : null;
    }
    if (this.isValidEgyptianPhone(value)) {
      return null;
    }
    // Show error immediately if prefix can never be valid; otherwise wait until blur or submit
    const hasInvalidPrefix = !EGYPTIAN_MOBILE_PREFIX_REGEX.test(value);
    if (hasInvalidPrefix || this.blurred || this.submitted) {
      return 'Invalid Egyptian number (010, 011, 012, 015 + 8 digits)';
    }
    return null;
  }

  onInputChange(rawValue: string): void {
    this.phoneValue = this.sanitize(rawValue);
    this.touched = true;
    this.submitted = false;
  }

  onBlur(): void {
    if (this.isDirty) {
      this.blurred = true;
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.save();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.reset();
    }
  }

  reset(): void {
    if (this.isSaving) return;
    this.phoneValue = this.committedPhone ?? '';
    this.touched = false;
    this.blurred = false;
    this.submitted = false;
  }

  save(): void {
    if (this.disabled || this.isSaving) return;

    this.touched = true;
    this.submitted = true;
    const sanitized = this.sanitize(this.phoneValue);
    this.phoneValue = sanitized;

    if (!this.isValidEgyptianPhone(sanitized)) {
      return;
    }

    if (sanitized === (this.committedPhone ?? '')) {
      this.touched = false;
      this.blurred = false;
      this.submitted = false;
      return;
    }

    const previousPhone = this.committedPhone;
    const previousStatus = this.status;

    // Optimistic UI update
    this.committedPhone = sanitized;
    this.deliveryPhoneChange.emit(sanitized);
    this.isSaving = true;

    this.ordersService
      .updateOrderStatus(this.orderId.toString(), this.status, true, sanitized)
      .subscribe({
        next: (response) => {
          this.isSaving = false;
          const confirmedPhone = response?.order?.delivery_phone ?? sanitized;
          const confirmedStatus = response?.order?.status ?? previousStatus;

          this.committedPhone = confirmedPhone;
          this.phoneValue = confirmedPhone ?? '';
          this.touched = false;
          this.blurred = false;
          this.submitted = false;

          this.deliveryPhoneChange.emit(confirmedPhone);
          if (confirmedStatus !== previousStatus) {
            this.statusChange.emit(confirmedStatus);
          }
          this.updated.emit({
            delivery_phone: confirmedPhone,
            status: confirmedStatus,
          });

          this.messageService?.clear(this.toastKey);
          this.messageService?.add({
            severity: 'success',
            summary: 'Delivery Phone Updated',
            detail: `Delivery phone updated to ${confirmedPhone}`,
            life: 3000,
            key: this.toastKey,
          });
        },
        error: (err) => {
          // Rollback optimistic update on failure
          this.isSaving = false;
          this.committedPhone = previousPhone;
          this.phoneValue = previousPhone ?? '';
          this.touched = false;
          this.blurred = false;
          this.submitted = false;

          this.deliveryPhoneChange.emit(previousPhone);
          this.updateError.emit(err);

          console.error('Error updating delivery phone', err);

          this.messageService?.clear(this.toastKey);
          this.messageService?.add({
            severity: 'error',
            summary: 'Update Failed',
            detail: 'Could not update delivery phone. Reverted to previous number.',
            life: 3000,
            key: this.toastKey,
          });
        },
      });
  }

  private sanitize(value: string): string {
    return (value || '').replace(/\D/g, '').slice(0, 11);
  }

  private isValidEgyptianPhone(value: string): boolean {
    return EGYPTIAN_MOBILE_REGEX.test(value);
  }
}
