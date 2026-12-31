export interface OrderStatusOption {
  label: string;
  value: string;
  icon: string;
  disabled?: boolean;
}

export const ORDER_STATUS_STEPS: readonly string[] = [
  'requested',
  'preparing',
  'out_for_delivery',
  'delivered',
  'canceled',
  'failed',
];

export const ORDER_STATUS_OPTIONS: readonly OrderStatusOption[] = [
  { label: 'Placed', value: 'requested', icon: 'pi pi-inbox text-yellow-500' },
  { label: 'Preparing', value: 'preparing', icon: 'pi pi-check-circle text-blue-500' },
  { label: 'On The Way', value: 'out_for_delivery', icon: 'pi pi-truck text-orange-500' },
  { label: 'Delivered', value: 'delivered', icon: 'pi pi-box text-green-500' },
  { label: 'Canceled', value: 'canceled', icon: 'pi pi-times-circle text-red-500' },
  { label: 'Failed', value: 'failed', icon: 'pi pi-times-circle text-red-500' },
];

const statusOptionsCache = new Map<string, OrderStatusOption[]>();

export function isTerminalOrderStatus(status?: string): boolean {
  return status === 'delivered' || status === 'canceled' || status === 'failed';
}

export function getOrderStatusClass(status?: string): string {
  switch (status) {
    case 'requested':
      return 'bg-yellow-200 text-yellow-800';
    case 'preparing':
      return 'bg-blue-200 text-blue-800';
    case 'out_for_delivery':
      return 'bg-orange-200 text-orange-800';
    case 'delivered':
      return 'bg-green-200 text-green-800';
    case 'canceled':
    case 'failed':
      return 'bg-red-200 text-red-800';
    default:
      return '';
  }
}

export function getAvailableOrderStatusOptions(
  currentStatus?: string
): OrderStatusOption[] {
  const key = currentStatus ?? '';
  const cached = statusOptionsCache.get(key);
  if (cached) {
    return cached;
  }

  const baseOptions =
    currentStatus === 'failed'
      ? ORDER_STATUS_OPTIONS
      : ORDER_STATUS_OPTIONS.filter((status) => status.value !== 'failed');

  const currentIndex = baseOptions.findIndex(
    (status) => status.value === currentStatus
  );
  const terminal = isTerminalOrderStatus(currentStatus);

  const options = baseOptions.map((status, index) => ({
    ...status,
    label:
      status.value === 'canceled'
        ? currentStatus === 'canceled'
          ? 'Canceled'
          : 'Cancel'
        : status.label,
    disabled: terminal
      ? status.value !== currentStatus
      : index < currentIndex,
  }));

  statusOptionsCache.set(key, options);
  return options;
}
