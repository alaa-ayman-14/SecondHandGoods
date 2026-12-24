import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { AccountLayout } from '../shared/account-layout/account-layout';
import { AuthService, ListingService } from '../core/services';
import { Listing } from '../core/models';

export type ListingFilterTab = 'All' | 'Available' | 'Sold';

@Component({
  selector: 'app-my-listings',
  imports: [AccountLayout, DatePipe, DecimalPipe],
  templateUrl: './my-listings.html',
  styleUrl: './my-listings.scss',
})
export class MyListings {
  private authService = inject(AuthService);
  private listingService = inject(ListingService);
  private router = inject(Router);

  activeTab = signal<ListingFilterTab>('All');
  listings = signal<Listing[]>([]);
  loading = signal<boolean>(true);
  deletingId = signal<string | null>(null);

  filteredListings = computed(() => {
    const tab = this.activeTab();
    const all = this.listings();
    if (tab === 'All') return all;
    return all.filter((item) => item.status === tab);
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (!user) {
        this.listings.set([]);
        this.loading.set(false);
        return;
      }
      this.loadListings(user.uid);
    });
  }

  setTab(tab: ListingFilterTab): void {
    this.activeTab.set(tab);
  }

  private async loadListings(sellerId: string): Promise<void> {
    this.loading.set(true);
    try {
      const items = await this.listingService.getListingsBySeller(sellerId);
      this.listings.set(items);
    } catch (err) {
      console.error('Failed to load seller listings:', err);
      this.listings.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  onEdit(item: Listing): void {
    this.router.navigate(['/edit-listing'], {
      queryParams: item.id ? { id: item.id } : undefined,
    });
  }

  onView(item: Listing): void {
    if (!item.id) return;
    this.router.navigate(['/item-details', item.id]);
  }

  async onDelete(item: Listing): Promise<void> {
    if (!item.id) return;
    const confirmed = window.confirm(`Delete "${item.title}"? This cannot be undone.`);
    if (!confirmed) return;

    this.deletingId.set(item.id);
    try {
      await this.listingService.deleteListing(item.id);
      this.listings.update((current) => current.filter((l) => l.id !== item.id));
    } catch (err) {
      console.error('Failed to delete listing:', err);
    } finally {
      this.deletingId.set(null);
    }
  }

  toDate(value: any): Date | null {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (value instanceof Date) return value;
    return new Date(value);
  }
}