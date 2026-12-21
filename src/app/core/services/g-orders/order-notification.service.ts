import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Subject,
  catchError,
  defer,
  expand,
  fromEvent,
  of,
  switchMap,
  take,
  takeUntil,
  timer,
} from 'rxjs';
import { NewOrders } from '../../Interfaces/g-orders/ICurrentOrdered';
import { OrdersService } from './orders.service';

type NotificationChannelMessage =
  | {
      type: 'ORDERS_SNAPSHOT';
      orders: NewOrders[];
      seenIds: number[];
      alertActive: boolean;
    }
  | { type: 'STOP_ALERT'; seenIds: number[] }
  | { type: 'REQUEST_SYNC' };

@Injectable({
  providedIn: 'root',
})
export class OrderNotificationService {
  private readonly ordersService = inject(OrdersService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly orders = signal<NewOrders[]>([]);
  readonly unseenCount = signal(0);
  readonly showAlert = signal(false);

  private readonly CHANNEL_NAME = 'koi-order-notifications';
  private readonly LOCK_NAME = 'koi-orders-poller';
  private readonly BASE_DELAY_MS = 10_000;
  private readonly MAX_BACKOFF_MS = 60_000;
  private readonly ORIGINAL_TITLE = 'KOI Sushi';

  private channel: BroadcastChannel | null = null;
  private stopPolling$ = new Subject<void>();
  private audio: HTMLAudioElement | null = null;

  private seenOrderIds = new Set<number>();
  private isLeader = false;
  private isStarted = false;
  private errorStreak = 0;
  private releaseLock?: () => void;

  constructor() {
    this.destroyRef.onDestroy(() => this.stop());
  }

  start(): void {
    if (this.isStarted) {
      return;
    }
    this.isStarted = true;
    this.errorStreak = 0;
    this.stopPolling$ = new Subject<void>();

    this.initAudio();
    this.initBroadcastChannel();
    this.requestNotificationPermission();

    // Ask the active leader tab for the latest snapshot immediately
    this.postChannelMessage({ type: 'REQUEST_SYNC' });

    if (typeof navigator !== 'undefined' && 'locks' in navigator) {
      navigator.locks
        .request(this.LOCK_NAME, () => {
          return new Promise<void>((resolve) => {
            if (!this.isStarted) {
              resolve();
              return;
            }
            this.releaseLock = resolve;
            this.isLeader = true;
            this.startPollingLoop();
          });
        })
        .catch(() => {
          if (this.isStarted && !this.isLeader) {
            this.isLeader = true;
            this.startPollingLoop();
          }
        });
    } else {
      // Fallback for browsers without Web Locks API
      this.isLeader = true;
      this.startPollingLoop();
    }
  }

  stop(): void {
    if (!this.isStarted) {
      return;
    }
    this.isStarted = false;
    this.isLeader = false;

    this.stopPolling$.next();
    this.stopPolling$.complete();

    this.stopAudio();

    if (this.releaseLock) {
      this.releaseLock();
      this.releaseLock = undefined;
    }

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    document.title = this.ORIGINAL_TITLE;
  }

  requestNotificationPermission(): void {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().then((permission) => {
        if (permission !== 'granted') {
          console.warn('Desktop notification permission denied');
        }
      });
    }
  }

  acknowledgeAlert(): void {
    this.orders().forEach((order) => this.seenOrderIds.add(order.id));
    this.unseenCount.set(0);
    this.showAlert.set(false);
    this.stopAudio();

    this.postChannelMessage({
      type: 'STOP_ALERT',
      seenIds: Array.from(this.seenOrderIds),
    });
  }

  private initAudio(): void {
    if (!this.audio && typeof Audio !== 'undefined') {
      this.audio = new Audio('assets/sounds/notification.mp3');
      this.audio.loop = true;
    }
  }

  private initBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') {
      return;
    }
    this.channel = new BroadcastChannel(this.CHANNEL_NAME);
    this.channel.onmessage = (
      event: MessageEvent<NotificationChannelMessage>
    ) => {
      const message = event.data;
      switch (message.type) {
        case 'ORDERS_SNAPSHOT': {
          this.seenOrderIds = new Set(message.seenIds);
          const unseen = message.orders.filter(
            (order) => !this.seenOrderIds.has(order.id)
          ).length;
          this.applyState(message.orders, unseen, message.alertActive);
          break;
        }
        case 'STOP_ALERT': {
          message.seenIds.forEach((id) => this.seenOrderIds.add(id));
          this.unseenCount.set(0);
          this.showAlert.set(false);
          this.stopAudio();
          break;
        }
        case 'REQUEST_SYNC': {
          if (this.isLeader) {
            this.postChannelMessage({
              type: 'ORDERS_SNAPSHOT',
              orders: this.orders(),
              seenIds: Array.from(this.seenOrderIds),
              alertActive: this.showAlert(),
            });
          }
          break;
        }
      }
    };
  }

  private postChannelMessage(message: NotificationChannelMessage): void {
    try {
      this.channel?.postMessage(message);
    } catch {
      // Ignore if channel was already closed during teardown
    }
  }

  private startPollingLoop(): void {
    const fetchOnce$ = defer(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return fromEvent(window, 'online').pipe(
          take(1),
          switchMap(() => this.ordersService.getCurrentOrders())
        );
      }
      return this.ordersService.getCurrentOrders();
    }).pipe(
      catchError((error) => {
        this.errorStreak++;
        console.error('Order notification polling failed:', error);
        return of(null);
      })
    );

    fetchOnce$
      .pipe(
        expand((response) => {
          if (response?.orders) {
            this.errorStreak = 0;
            this.handleLeaderOrders(response.orders);
          }

          const delayMs =
            this.errorStreak === 0
              ? this.BASE_DELAY_MS
              : Math.min(
                  this.BASE_DELAY_MS * Math.pow(2, this.errorStreak - 1),
                  this.MAX_BACKOFF_MS
                );

          return timer(delayMs).pipe(switchMap(() => fetchOnce$));
        }),
        takeUntil(this.stopPolling$)
      )
      .subscribe();
  }

  private handleLeaderOrders(orders: NewOrders[]): void {
    // Keep only seen IDs that still exist in the active orders list
    const activeIds = new Set(orders.map((order) => order.id));
    this.seenOrderIds = new Set(
      Array.from(this.seenOrderIds).filter((id) => activeIds.has(id))
    );

    const unseenOrders = orders.filter(
      (order) => !this.seenOrderIds.has(order.id)
    );
    const shouldAlert = unseenOrders.length > 0;
    const wasAlertActive = this.showAlert();

    this.applyState(orders, unseenOrders.length, shouldAlert);

    if (shouldAlert) {
      if (!wasAlertActive || this.audio?.paused) {
        this.audio
          ?.play()
          .catch(() => console.warn('Audio blocked by browser'));
      }
      if (!wasAlertActive) {
        this.showDesktopNotification(unseenOrders.length);
      }
    } else {
      this.stopAudio();
    }

    this.postChannelMessage({
      type: 'ORDERS_SNAPSHOT',
      orders,
      seenIds: Array.from(this.seenOrderIds),
      alertActive: shouldAlert,
    });
  }

  private applyState(
    orders: NewOrders[],
    unseen: number,
    alertActive: boolean
  ): void {
    this.orders.set(orders);
    this.ordersService.currentOrdersCount.set(orders.length);
    this.unseenCount.set(unseen);
    this.showAlert.set(alertActive);
    this.updateTitle(orders.length);
  }

  private updateTitle(count: number): void {
    document.title =
      count > 0
        ? `${this.ORIGINAL_TITLE} (${count}) New Orders`
        : this.ORIGINAL_TITLE;
  }

  private stopAudio(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
  }

  private showDesktopNotification(newOrderCount: number): void {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      const notification = new Notification('KOI Sushi - New Orders!', {
        body: `${newOrderCount} new order(s) received! Click to view.`,
        icon: './assets/images/Login_Logo.png',
        tag: 'koi-new-orders',
      });
      notification.onclick = () => {
        window.focus();
        this.router.navigate(['/dashboard/orders/orders']);
        notification.close();
      };
    }
  }
}
