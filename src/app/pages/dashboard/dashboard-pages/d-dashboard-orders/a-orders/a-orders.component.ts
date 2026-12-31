import { CommonModule } from '@angular/common';
import { Component, effect, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import dayjs, { Dayjs } from 'dayjs';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import { NgxDaterangepickerMd } from 'ngx-daterangepicker-material';
import { NgxSpinnerService } from 'ngx-spinner';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';
import { Table, TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { timer } from 'rxjs';
import { ISelectOptions } from '../../../../../core/Interfaces/core/ISelectOptions';
import {
  IAllOrders,
  OrderData,
} from '../../../../../core/Interfaces/g-orders/IAllOrders';
import { IAllBranches } from '../../../../../core/Interfaces/j-branches/IAllBranches';
import { OrdersService } from '../../../../../core/services/g-orders/orders.service';
import { LoadingDataBannerComponent } from '../../../../../shared/components/loading-data-banner/loading-data-banner.component';
import { NoDataFoundBannerComponent } from '../../../../../shared/components/no-data-found-banner/no-data-found-banner.component';
import { DeliveryPhoneInputComponent } from '../components/delivery-phone-input/delivery-phone-input.component';
import {
  getAvailableOrderStatusOptions,
  getOrderStatusClass,
  isTerminalOrderStatus,
  ORDER_STATUS_STEPS,
} from '../order-status.constants';

dayjs.extend(isSameOrAfter);
dayjs.extend(isSameOrBefore);

@Component({
  selector: 'app-a-orders',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    RouterLink,
    DropdownModule,
    ToastModule,
    ConfirmDialogModule,
    LoadingDataBannerComponent,
    TableModule,
    CommonModule,
    NoDataFoundBannerComponent,
    NgxDaterangepickerMd,
    DeliveryPhoneInputComponent,
  ],
  templateUrl: './a-orders.component.html',
  styleUrl: './a-orders.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class AOrdersComponent implements OnInit {
  orders: OrderData[] = [];
  filteredOrders: OrderData[] = [];
  allOrders!: IAllOrders;
  statusSteps = [...ORDER_STATUS_STEPS];
  private previousStatuses = new Map<number, string>();
  searchValue: string = '';
  allBranches!: IAllBranches;
  totalRecords!: number;
  isAdmin = true;
  private ordersService = inject(OrdersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private activatedRoute = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  messageService = inject(MessageService);
  rowsPerPage = 10;
  currentPage = 1;
  // Date Filter Properties
  isDropdownOpen = false;
  selectedRange: any = {
    startDate: null,
    endDate: null,
  };

  datePresets: any = {
    Today: [dayjs().format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')],
    Yesterday: [
      dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
      dayjs().subtract(1, 'day').format('YYYY-MM-DD'),
    ],
    'Last 7 Days': [
      dayjs().subtract(7, 'day').format('YYYY-MM-DD'),
      dayjs().format('YYYY-MM-DD'),
    ],
    'Last 30 Days': [
      dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
      dayjs().format('YYYY-MM-DD'),
    ],
    'This Month': [
      dayjs().startOf('month').format('YYYY-MM-DD'),
      dayjs().endOf('month').format('YYYY-MM-DD'),
    ],
    'Last Month': [
      dayjs().subtract(1, 'month').startOf('month').format('YYYY-MM-DD'),
      dayjs().subtract(1, 'month').endOf('month').format('YYYY-MM-DD'),
    ],
    'Custom Range': null,
  };

  selected!: { start: Dayjs; end: Dayjs };

  constructor() {
    effect(() => {
      this.ordersService.currentOrdersCount();
      this.loadOrders();
    });
  }

  ngOnInit(): void {
    this.initDropDownFilter();
    this.allBranches = this.activatedRoute.snapshot.data['branches'];
    this.loadOrders();
  }

  loadOrders() {
    this.ordersService.getAllOrders(this.currentPage, this.rowsPerPage, this.selectedRange.startDate, this.selectedRange.endDate).subscribe({
      next: (data) => {
        this.allOrders = data
        this.filteredOrders = this.allOrders.orders.data

        // Sort by order_date in descending order (latest first)


        this.orders = [...this.filteredOrders];
        this.previousStatuses.clear();
        this.orders.forEach((order) => {
          this.previousStatuses.set(order.id, order.status);
        });

        this.totalRecords = this.allOrders.orders.total;
      },
      error: (err) => console.error('Failed to load orders', err),
    });
  }

  // Date Filter Methods
  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  applyFilter() {
    this.orders = [...this.filteredOrders];
    this.isDropdownOpen = false;
    this.ngxSpinnerService.show('actionsLoader');
    this.loadOrders()
    timer(300).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
  }

  onDateSelected(event: any) {
    this.selectedRange = event;
    this.applyFilter();
  }

  clear(dt: Table): void {
    dt.reset();
    this.selectedRange = {
      startDate: null,
      endDate: null,
    };
    this.loadOrders()
  }

  getStatusIndex(status: string): number {
    return this.statusSteps.indexOf(status);
  }

  isNonCashPayment(method?: string): boolean {
    if (!method) return false;
    return method.trim().toLowerCase() !== 'cash';
  }

  cancelOrder(order: OrderData) {
    if (this.isNonCashPayment(order.payment_method)) {
      const methodLabel = this.getPaymentMethodLabel(order.payment_method);
      this.confirmationService.confirm({
        message: `This order was paid via "${methodLabel}". Are you sure you want to cancel this order?`,
        header: 'Warning: Online / Card Payment',
        icon: 'pi pi-exclamation-triangle text-amber-500',
        acceptLabel: 'Yes, Cancel Order',
        rejectLabel: 'No, Keep Order',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-text',
        accept: () => {
          this.updateOrderStatus(order, false);
        },
      });
    } else {
      this.updateOrderStatus(order, false);
    }
  }

  onStatusChange(order: OrderData, event: any) {
    const newStatus = event.value;
    const previousStatus = this.previousStatuses.get(order.id) ?? order.status;

    if (newStatus === 'canceled' && this.isNonCashPayment(order.payment_method)) {
      const methodLabel = this.getPaymentMethodLabel(order.payment_method);
      this.confirmationService.confirm({
        message: `This order was paid via "${methodLabel}". Are you sure you want to cancel this order?`,
        header: 'Warning: Online / Card Payment',
        icon: 'pi pi-exclamation-triangle text-amber-500',
        acceptLabel: 'Yes, Cancel Order',
        rejectLabel: 'No, Keep Order',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-text',
        accept: () => {
          this.updateOrderStatus(order, true, previousStatus);
        },
        reject: () => {
          order.status = previousStatus;
        },
      });
    } else {
      this.updateOrderStatus(order, true, previousStatus);
    }
  }

  updateOrderStatus(order: OrderData, isStatus: boolean, rollbackStatus?: string) {
    const previousStatus =
      rollbackStatus ?? this.previousStatuses.get(order.id) ?? order.status;

    this.messageService.clear('orderStatusMessage');

    // Optimistic UI for Cancel via action button: Remove immediately without loading
    if (!isStatus) {
      this.removeOrder(order.id);
    } else {
      this.ngxSpinnerService.show('actionsLoader');
    }

    this.ordersService
      .updateOrderStatus(
        order.id.toString(),
        order.status,
        isStatus,
        order.delivery_phone
      )
      .subscribe({
        next: (response) => {
          if (isStatus) {
            timer(200).subscribe(() =>
              this.ngxSpinnerService.hide('actionsLoader')
            );
          }

          const newStatus = response.order?.status || previousStatus;

          if (isStatus) {
            if (newStatus === 'delivered' || newStatus === 'canceled') {
              this.previousStatuses.delete(order.id);
              this.removeOrder(order.id);
            } else {
              order.status = newStatus;
              this.previousStatuses.set(order.id, newStatus);
            }
          } else {
            this.previousStatuses.delete(order.id);
          }

          this.messageService.add({
            severity: 'success',
            summary: 'Status Updated',
            detail: isStatus ? `Order status changed to "${newStatus}"` : 'Order cancelled successfully',
            life: 3000,
            key: 'orderStatusMessage',
          });
        },
        error: (err) => {
          // 🔁 rollback
          if (isStatus) {
            order.status = previousStatus;
            this.previousStatuses.set(order.id, previousStatus);
            timer(200).subscribe(() =>
              this.ngxSpinnerService.hide('actionsLoader')
            );
          } else {
            // Revert optimistic removal
            this.orders.unshift(order);
            this.applyFilters();
          }

          console.error('Error updating status', err);

          this.messageService.add({
            severity: 'error',
            summary: 'Update Failed',
            detail: 'Could not update order status.',
            life: 3000,
            key: 'orderStatusMessage',
          });
        },
      });
  }

  removeOrder(orderId: number) {
    this.orders = this.orders.filter((order) => order.id !== orderId);
    this.applyFilters();
  }

  findBranches(id: number): string | undefined {
    return this.allBranches.data.find((e) => e.id === id)
      ?.title_en;
  }
  getStatusClass(status: string): string {
    return getOrderStatusClass(status);
  }
  getAvailableStatusOptions(currentStatus: string) {
    return getAvailableOrderStatusOptions(currentStatus);
  }
  isTerminalStatus(status?: string): boolean {
    return isTerminalOrderStatus(status);
  }


  getPagination(): number[] {
    if (this.totalRecords === 0) return [0];

    const options = [10, 100, 500, 1000];
    const validOptions = options.filter((opt) => opt <= this.totalRecords);

    if (!validOptions.includes(this.totalRecords)) {
      validOptions.push(this.totalRecords);
    }

    return validOptions.sort((a, b) => a - b);
  }

  // Dropdown
  selectedStatus: string = '';
  selectOptions: ISelectOptions[] = [];
  onFilterChange(value: string): void {
    if (value) {
      // Filter the blogs based on the selected category
      this.orders = this.filteredOrders.filter((ele) => {
        return ele.status.toString().includes(value);
      });
    } else {
      // Reset to original data if no category is selected
      this.orders = [...this.filteredOrders];
    }

    // Maintain sorting by order_date in descending order after filtering
    this.orders.sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return dateB - dateA; // Descending order
    });
  }

  initDropDownFilter(): void {
    this.selectOptions = [
      {
        label: 'placed',
        value: '1',
      },
      {
        label: 'confirmed',
        value: '0',
      },
      {
        label: 'on the way',
        value: '0',
      },
    ];
  }
  onPageChange(event: any) {
    this.rowsPerPage = event.rows;
    this.currentPage = (event.first / event.rows) + 1
    this.loadOrders();
  }
  onSort(event: any) {
    const { field, order } = event;

    this.filteredOrders.sort((a: any, b: any) => {
      let valueA = a[field];
      let valueB = b[field];
      if (field === 'user') {
        valueA = valueA?.name;
        valueB = valueB?.name;
      }
      if (field === 'address') {
        valueA = valueA?.address;
        valueB = valueB?.address;
      }

      if (order === -1) {
        return valueA > valueB ? -1 : valueA < valueB ? 1 : 0;
      } else {
        return valueA < valueB ? -1 : valueA > valueB ? 1 : 0;
      }
    });
  }
  getPaymentMethodLabel(method?: string): string {
    if (!method) return 'N/A';
    const normalized = method.trim().toLowerCase();
    if (normalized === 'cash') return 'Cash';
    if (normalized === 'payusingcc') return 'Credit/Debit card';
    return method;
  }

  getPaymentMethodClass(method?: string): string {
    if (!method) return 'text-gray-500';
    const normalized = method.trim().toLowerCase();
    if (normalized === 'cash') {
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-1 rounded text-xs font-semibold';
    }
    if (normalized === 'payusingcc') {
      return 'bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-1 rounded text-xs font-semibold';
    }
    return 'bg-gray-100 text-gray-700 border border-gray-200 px-2 py-1 rounded text-xs font-semibold';
  }

  currentSearchTerm: string = '';
  applyFilters(): void {
    let filtered = [...this.orders];

    // Apply search term filter
    if (this.currentSearchTerm) {
      filtered = filtered.filter((order) => {
        return (
          order.id.toString().includes(this.currentSearchTerm) ||
          order.user?.name.toLowerCase().includes(this.currentSearchTerm) ||
          order.total_price.toString().includes(this.currentSearchTerm) ||
          order.payment_method?.toLowerCase().includes(this.currentSearchTerm) ||
          order.delivery_phone?.toLowerCase().includes(this.currentSearchTerm) ||
          this.getPaymentMethodLabel(order.payment_method).toLowerCase().includes(this.currentSearchTerm)
        );
      });
    }

    this.filteredOrders = filtered;
  }
  onGlobalFilter(table: Table, event: Event) {

    this.currentSearchTerm = (
      event.target as HTMLInputElement
    ).value.toLowerCase();
    this.applyFilters()
    table.filterGlobal(this.currentSearchTerm, 'contains');
  }
}
