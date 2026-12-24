import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Listing, ListingCategory } from '../core/models';
import { AuthService, ListingService, WishlistService } from '../core/services';
import { AccountLayout } from '../shared/account-layout/account-layout';
import { SearchStateService } from '../shared/search-state.service';

export type HomeCategoryFilter = ListingCategory | 'All finds';
export type PriceRangeKey = 'any' | 'under-50' | '50-150' | '150-500' | 'over-500';

@Component({
  selector: 'app-home',
  imports: [AccountLayout, RouterLink, FormsModule, DecimalPipe],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {
  private listingService = inject(ListingService);
  private wishlistService = inject(WishlistService);
  private authService = inject(AuthService);
  private searchState = inject(SearchStateService);
  private router = inject(Router);

  readonly categories: HomeCategoryFilter[] = [
    'All finds',
    'Furniture',
    'Electronics',
    'Home & living',
    'Fashion',
    'Sports & outdoors',
    'Books & hobbies',
    'Others',
  ];

  allListings = signal<Listing[]>([]);
  loading = signal<boolean>(true);
  errorMessage = signal<string>('');

  selectedCategory = signal<HomeCategoryFilter>('All finds');
  selectedLocation = signal<string>('');
  selectedPriceRange = signal<PriceRangeKey>('any');

  wishlistedIds = signal<Set<string>>(new Set());
  togglingIds = signal<Set<string>>(new Set());

  availableLocations = computed(() => {
    const unique = new Set<string>();
    for (const item of this.allListings()) {
      const loc = item.location?.trim();
      if (loc) unique.add(loc);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  });

  filteredListings = computed(() => {
    let items = this.allListings();

    const category = this.selectedCategory();
    if (category !== 'All finds') {
      items = items.filter((item) => item.category === category);
    }

    const location = this.selectedLocation().trim().toLowerCase();
    if (location) {
      items = items.filter((item) => item.location.toLowerCase().includes(location));
    }

    const priceRange = this.selectedPriceRange();
    if (priceRange === 'under-50') {
      items = items.filter((item) => item.price < 50);
    } else if (priceRange === '50-150') {
      items = items.filter((item) => item.price >= 50 && item.price <= 150);
    } else if (priceRange === '150-500') {
      items = items.filter((item) => item.price > 150 && item.price <= 500);
    } else if (priceRange === 'over-500') {
      items = items.filter((item) => item.price > 500);
    }

    const keyword = this.searchState.query().trim().toLowerCase();
    if (keyword) {
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.description.toLowerCase().includes(keyword) ||
          item.location.toLowerCase().includes(keyword)
      );
    }

    return items;
  });

  hasActiveFilters = computed(
    () =>
      this.selectedCategory() !== 'All finds' ||
      this.selectedLocation() !== '' ||
      this.selectedPriceRange() !== 'any' ||
      this.searchState.query().trim() !== ''
  );

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      if (!user) {
        this.wishlistedIds.set(new Set());
        return;
      }
      this.loadWishlistIds();
    });
  }

  async ngOnInit(): Promise<void> {
    await this.loadListings();
  }

  private async loadListings(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const listings = await this.listingService.getAvailableListings();
      this.allListings.set(listings);
    } catch (err) {
      console.error('Failed to load listings:', err);
      this.errorMessage.set('Could not load listings right now. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  private async loadWishlistIds(): Promise<void> {
    try {
      const saved = await this.wishlistService.getUserWishlist();
      const ids = new Set<string>();
      for (const item of saved) {
        if (item.id) ids.add(item.id);
      }
      this.wishlistedIds.set(ids);
    } catch (err) {
      console.error('Failed to load wishlist state:', err);
    }
  }

  selectCategory(category: HomeCategoryFilter): void {
    this.selectedCategory.set(category);
  }

  resetFilters(): void {
    this.selectedCategory.set('All finds');
    this.selectedLocation.set('');
    this.selectedPriceRange.set('any');
    this.searchState.clear();
  }

  isSaved(listingId?: string): boolean {
    if (!listingId) return false;
    return this.wishlistedIds().has(listingId);
  }

  isToggling(listingId?: string): boolean {
    if (!listingId) return false;
    return this.togglingIds().has(listingId);
  }

  async onToggleWishlist(event: Event, item: Listing): Promise<void> {
    event.stopPropagation();
    if (!item.id || this.isToggling(item.id)) return;

    if (!this.authService.getCurrentUserId()) {
      await this.router.navigate(['/login']);
      return;
    }

    const id = item.id;
    this.togglingIds.update((set) => {
      const next = new Set(set);
      next.add(id);
      return next;
    });

    try {
      const added = await this.wishlistService.toggleWishlist(id);
      this.wishlistedIds.update((set) => {
        const next = new Set(set);
        if (added) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    } catch (err) {
      console.error('Failed to toggle wishlist:', err);
    } finally {
      this.togglingIds.update((set) => {
        const next = new Set(set);
        next.delete(id);
        return next;
      });
    }
  }

  onOpenItem(item: Listing): void {
    if (!item.id) return;
    this.router.navigate(['/item-details', item.id]);
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/chair.png')) {
      img.src = '/images/chair.png';
    }
  }
}
