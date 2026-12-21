import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  inject,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { RippleModule } from 'primeng/ripple';
import { SidebarModule } from 'primeng/sidebar';
import { DashboardLayoutService } from '../../../core/services/core/dashboard-layout.service';
import { OrderNotificationService } from '../../../core/services/g-orders/order-notification.service';

@Component({
  selector: 'app-dashboard-top-bar',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    SidebarModule,
    InputTextModule,
    BadgeModule,
    RadioButtonModule,
    InputSwitchModule,
    RippleModule,
    ButtonModule,
    DialogModule,
  ],
  templateUrl: './dashboard-top-bar.component.html',
  styleUrl: './dashboard-top-bar.component.scss',
})
export class DashboardTopBarComponent implements OnInit, OnDestroy {
  @Input() isShow: boolean = true;

  showNotifications: boolean = false;

  items!: MenuItem[];

  @ViewChild('menubutton') menuButton!: ElementRef;

  @ViewChild('topbarmenubutton') topbarMenuButton!: ElementRef;

  @ViewChild('topbarmenu') menu!: ElementRef;

  layoutService = inject(DashboardLayoutService);
  notificationService = inject(OrderNotificationService);

  ngOnInit(): void {
    this.notificationService.start();
  }

  ngOnDestroy(): void {
    this.notificationService.stop();
  }

  toggleNotifications(): void {
    this.showNotifications = !this.showNotifications;
    this.notificationService.requestNotificationPermission();
  }

  stopNotification(): void {
    this.notificationService.acknowledgeAlert();
  }
}
