import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AccountLayout } from '../shared/account-layout/account-layout';
import { NotificationService, PurchaseService } from '../core/services';
import { AppNotification } from '../core/models';

@Component({
  selector: 'app-notifications',
  imports: [AccountLayout],
  templateUrl: './notifications.html',
  styleUrl: './notifications.scss',
})
export class Notifications {
  private notificationService = inject(NotificationService);
  private purchaseService = inject(PurchaseService);
  private router = inject(Router);

  processingId = signal<string | null>(null);
  items = this.notificationService.notifications;

  async onNotificationClick(notif: AppNotification): Promise<void> {
    if (!notif.id) return;

    if (!notif.isRead) {
      await this.notificationService.markAsRead(notif.id);
    }

    if (notif.type === 'NEW_MESSAGE') {
      this.router.navigate(['/messages']);
    } else if (
      (notif.type === 'PRICE_DROP' || notif.type === 'ITEM_SOLD') &&
      notif.referenceId
    ) {
      this.router.navigate(['/item-details', notif.referenceId]);
    }
  }

  async onRespondToBuyRequest(
    event: Event,
    notif: AppNotification,
    decision: 'Complete' | 'Rejected'
  ): Promise<void> {
    event.stopPropagation();
    if (!notif.id || !notif.purchaseId || this.processingId() === notif.id) return;

    this.processingId.set(notif.id);
    try {
      await this.purchaseService.respondToBuyRequest(
        notif.purchaseId,
        decision,
        notif.id
      );
    } catch (err) {
      console.error('Failed to respond to buy request:', err);
    } finally {
      this.processingId.set(null);
    }
  }

  formatRelativeTime(value: any): string {
    if (!value) return 'Just now';
    const millis =
      typeof value.toMillis === 'function'
        ? value.toMillis()
        : value instanceof Date
          ? value.getTime()
          : new Date(value).getTime();

    const diffMinutes = Math.max(1, Math.floor((Date.now() - millis) / 60000));
    if (diffMinutes < 60) return `${diffMinutes} min ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
  }
}