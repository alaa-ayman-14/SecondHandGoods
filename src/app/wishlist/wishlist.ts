import { Component, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { AccountLayout } from '../shared/account-layout/account-layout';
import { AuthService, WishlistService } from '../core/services';
import { Listing } from '../core/models';

@Component({
  selector: 'app-wishlist',
  imports: [AccountLayout, DecimalPipe],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.scss',
})
export class Wishlist {
  private authService = inject(AuthService);
  private wishlistService = inject(WishlistService);
  private router = inject(Router);

  items = signal<Listing[]>([]);
  loading = signal<boolean>(true);
  removingId = signal<string | null>(null);

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (!user) {
        this.items.set([]);
        this.loading.set(false);
        return;
      }
      this.loadWishlist();
    });
  }

  private async loadWishlist(): Promise<void> {
    this.loading.set(true);
    try {
      const savedListings = await this.wishlistService.getUserWishlist();
      this.items.set(savedListings);
    } catch (err) {
      console.error('Failed to load wishlist:', err);
      this.items.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async onRemoveFromWishlist(event: Event, item: Listing): Promise<void> {
    event.stopPropagation();
    if (!item.id || this.removingId() === item.id) return;

    this.removingId.set(item.id);
    try {
      await this.wishlistService.toggleWishlist(item.id);
      this.items.update((current) => current.filter((entry) => entry.id !== item.id));
    } catch (err) {
      console.error('Failed to remove wishlist item:', err);
    } finally {
      this.removingId.set(null);
    }
  }

  onOpenItem(item: Listing): void {
    if (!item.id) return;
    this.router.navigate(['/item-details', item.id]);
  }
}