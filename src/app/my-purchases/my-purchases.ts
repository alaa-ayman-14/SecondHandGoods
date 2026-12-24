import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { AccountLayout } from '../shared/account-layout/account-layout';
import { AuthService, PurchaseService } from '../core/services';
import { Purchase, PurchaseStatus } from '../core/models';

export type PurchaseFilterTab = 'All' | PurchaseStatus;

@Component({
  selector: 'app-my-purchases',
  imports: [AccountLayout, DatePipe, DecimalPipe],
  templateUrl: './my-purchases.html',
  styleUrl: './my-purchases.scss',
})
export class MyPurchases {
  private authService = inject(AuthService);
  private purchaseService = inject(PurchaseService);
  private router = inject(Router);

  activeTab = signal<PurchaseFilterTab>('All');
  purchases = signal<Purchase[]>([]);
  loading = signal<boolean>(true);

  filteredPurchases = computed(() => {
    const tab = this.activeTab();
    const all = this.purchases();
    if (tab === 'All') return all;
    return all.filter((item) => item.status === tab);
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (!user) {
        this.purchases.set([]);
        this.loading.set(false);
        return;
      }
      this.loadPurchases();
    });
  }

  setTab(tab: PurchaseFilterTab): void {
    this.activeTab.set(tab);
  }

  private async loadPurchases(): Promise<void> {
    this.loading.set(true);
    try {
      const items = await this.purchaseService.getMyPurchases();
      this.purchases.set(items);
    } catch (err) {
      console.error('Failed to load purchases:', err);
      this.purchases.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  onLeaveReview(purchase: Purchase): void {
    this.router.navigate(['/rate-feedback'], {
      queryParams: {
        purchaseId: purchase.id,
        sellerName: purchase.sellerName,
        sellerId: purchase.sellerId,
        listingTitle: purchase.listingTitle,
      },
    });
  }

  toDate(value: any): Date | null {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (value instanceof Date) return value;
    return new Date(value);
  }
}