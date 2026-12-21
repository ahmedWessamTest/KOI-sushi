import { CdkOverlayOrigin, ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import {
  DeliveryPhoneHistoryService,
  EGYPTIAN_MOBILE_PREFIX_REGEX,
  isValidEgyptianPhone,
  sanitizeDeliveryPhone,
} from '../../../../../../core/services/g-orders/delivery-phone-history.service';
import { OrdersService } from '../../../../../../core/services/g-orders/orders.service';

@Component({
  selector: 'app-delivery-phone-input',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    TooltipModule,
    OverlayModule,
  ],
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

  @ViewChild('inputBox', { read: ElementRef }) inputBoxRef?: ElementRef<HTMLElement>;
  @ViewChild('phoneInput') phoneInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild(CdkOverlayOrigin) overlayOrigin?: CdkOverlayOrigin;

  phoneValue = '';
  committedPhone: string | null = null;
  isSaving = false;
  touched = false;
  blurred = false;
  submitted = false;

  isSuggestionsOpen = false;
  activeIndex = -1;
  private showAllSuggestions = false;

  readonly overlayPositions: ConnectedPosition[] = [
    {
      originX: 'start',
      originY: 'bottom',
      overlayX: 'start',
      overlayY: 'top',
      offsetY: 4,
    },
    {
      originX: 'start',
      originY: 'top',
      overlayX: 'start',
      overlayY: 'bottom',
      offsetY: -4,
    },
  ];

  private ordersService = inject(OrdersService);
  private phoneHistoryService = inject(DeliveryPhoneHistoryService);
  private messageService = inject(MessageService, { optional: true });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['deliveryPhone'] && !this.isSaving) {
      const incoming = sanitizeDeliveryPhone(this.deliveryPhone);
      this.committedPhone = incoming || null;
      this.phoneValue = incoming;
      this.touched = false;
      this.blurred = false;
      this.submitted = false;
    }
  }

  get savedPhones(): string[] {
    return this.phoneHistoryService.phones();
  }

  get filteredSuggestions(): string[] {
    return this.showAllSuggestions
      ? this.phoneHistoryService.phones()
      : this.phoneHistoryService.getSuggestions(this.phoneValue);
  }

  get isDirty(): boolean {
    return sanitizeDeliveryPhone(this.phoneValue) !== (this.committedPhone ?? '');
  }

  get isValid(): boolean {
    return isValidEgyptianPhone(this.phoneValue);
  }

  get validationError(): string | null {
    const value = sanitizeDeliveryPhone(this.phoneValue);
    if (!this.touched && !this.submitted) {
      return null;
    }
    if (!value) {
      return this.submitted ? 'Delivery phone is required' : null;
    }
    if (isValidEgyptianPhone(value)) {
      return null;
    }
    // Show error immediately if prefix can never be valid; otherwise wait until blur or submit
    const hasInvalidPrefix = !EGYPTIAN_MOBILE_PREFIX_REGEX.test(value);
    if (hasInvalidPrefix || this.blurred || this.submitted) {
      return 'Invalid Egyptian number (010, 011, 012, 015 + 8 digits)';
    }
    return null;
  }

  get dropdownWidth(): number {
    return Math.max(this.inputBoxRef?.nativeElement?.offsetWidth || 0, 232);
  }

  openSuggestions(showAll = false): void {
    if (this.disabled || this.isSaving) return;
    this.showAllSuggestions = showAll;
    if (this.filteredSuggestions.length > 0) {
      this.isSuggestionsOpen = true;
      this.activeIndex = -1;
    } else {
      this.isSuggestionsOpen = false;
    }
  }

  toggleSuggestions(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.disabled || this.isSaving) return;

    if (this.isSuggestionsOpen) {
      this.closeSuggestions();
    } else {
      this.openSuggestions(true);
      this.phoneInputRef?.nativeElement?.focus();
    }
  }

  closeSuggestions(): void {
    this.isSuggestionsOpen = false;
    this.activeIndex = -1;
    this.showAllSuggestions = false;
  }

  onOverlayOutsideClick(event: MouseEvent): void {
    const target = event.target as Node | null;
    if (target && this.inputBoxRef?.nativeElement?.contains(target)) {
      return;
    }
    this.closeSuggestions();
  }

  onInputChange(rawValue: string): void {
    this.phoneValue = sanitizeDeliveryPhone(rawValue);
    this.touched = true;
    this.submitted = false;
    this.showAllSuggestions = false;
    this.activeIndex = -1;

    if (this.filteredSuggestions.length > 0) {
      this.isSuggestionsOpen = true;
    } else {
      this.isSuggestionsOpen = false;
    }
  }

  onFocus(): void {
    this.openSuggestions(!this.isDirty);
  }

  onInputClick(): void {
    if (!this.isSuggestionsOpen) {
      this.openSuggestions(!this.isDirty);
    }
  }

  onBlur(): void {
    if (this.isDirty) {
      this.blurred = true;
    }
    this.closeSuggestions();
  }

  selectSuggestion(phone: string, event?: MouseEvent): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.phoneValue = sanitizeDeliveryPhone(phone);
    this.touched = true;
    this.blurred = false;
    this.submitted = false;
    this.closeSuggestions();
    this.phoneInputRef?.nativeElement?.focus();
  }

  removeSuggestion(phone: string, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.phoneHistoryService.removePhone(phone);

    const remaining = this.filteredSuggestions;
    if (remaining.length === 0) {
      this.closeSuggestions();
    } else if (this.activeIndex >= remaining.length) {
      this.activeIndex = remaining.length - 1;
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    const suggestions = this.filteredSuggestions;

    if (event.key === 'ArrowDown') {
      if (suggestions.length > 0) {
        event.preventDefault();
        if (!this.isSuggestionsOpen) {
          this.isSuggestionsOpen = true;
          this.activeIndex = 0;
        } else {
          this.activeIndex = (this.activeIndex + 1) % suggestions.length;
        }
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      if (suggestions.length > 0 && this.isSuggestionsOpen) {
        event.preventDefault();
        this.activeIndex = (this.activeIndex - 1 + suggestions.length) % suggestions.length;
      }
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (this.isSuggestionsOpen && this.activeIndex >= 0 && suggestions[this.activeIndex]) {
        this.selectSuggestion(suggestions[this.activeIndex]);
      } else {
        this.closeSuggestions();
        this.save();
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.isSuggestionsOpen) {
        this.closeSuggestions();
      } else {
        this.reset();
      }
    }
  }

  reset(): void {
    if (this.isSaving) return;
    this.phoneValue = this.committedPhone ?? '';
    this.touched = false;
    this.blurred = false;
    this.submitted = false;
    this.closeSuggestions();
  }

  save(): void {
    if (this.disabled || this.isSaving) return;

    this.touched = true;
    this.submitted = true;
    const sanitized = sanitizeDeliveryPhone(this.phoneValue);
    this.phoneValue = sanitized;

    if (!isValidEgyptianPhone(sanitized)) {
      return;
    }

    if (sanitized === (this.committedPhone ?? '')) {
      this.touched = false;
      this.blurred = false;
      this.submitted = false;
      this.closeSuggestions();
      return;
    }

    const previousPhone = this.committedPhone;
    const previousStatus = this.status;

    // Optimistic UI update
    this.committedPhone = sanitized;
    this.deliveryPhoneChange.emit(sanitized);
    this.isSaving = true;
    this.closeSuggestions();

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

          // Save valid delivery phone locally for future recommendations
          this.phoneHistoryService.addPhone(confirmedPhone);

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
}
