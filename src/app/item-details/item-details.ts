import { DatePipe, DecimalPipe, Location, UpperCasePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { auth } from '../core/config/firebase.config';
import { Listing, UserProfile } from '../core/models';
import {
  AuthService,
  ChatService,
  ListingService,
  PurchaseService,
  UserService,
  WishlistService,
} from '../core/services';
import { AccountLayout } from '../shared/account-layout/account-layout';

@Component({
  selector: 'app-item-details',
  imports: [AccountLayout, RouterLink, DecimalPipe, DatePipe, UpperCasePipe],
  templateUrl: './item-details.html',
  styleUrl: './item-details.scss',
})
export class ItemDetails implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);

  private authService = inject(AuthService);
  private listingService = inject(ListingService);
  private userService = inject(UserService);
  private wishlistService = inject(WishlistService);
  private purchaseService = inject(PurchaseService);
  private chatService = inject(ChatService);

  listing = signal<Listing | null>(null);
  seller = signal<UserProfile | null>(null);
  loading = signal<boolean>(true);
  notFound = signal<boolean>(false);
  errorMessage = signal<string>('');
  actionFeedback = signal<string>('');
  actionError = signal<string>('');

  wishlisted = signal<boolean>(false);
  togglingWishlist = signal<boolean>(false);
  buying = signal<boolean>(false);
  buyRequested = signal<boolean>(false);
  startingChat = signal<boolean>(false);

  isOwnListing = computed(() => {
    const item = this.listing();
    const uid = this.authService.currentFirebaseUser()?.uid ?? this.authService.getCurrentUserId();
    return Boolean(item && uid && item.sellerId === uid);
  });

  sellerProfileRoute = computed(() => {
    const item = this.listing();
    if (!item) return ['/home'];
    return this.isOwnListing() ? ['/profile'] : ['/seller-profile', item.sellerId];
  });

  sellerDisplayName = computed(() => {
    return this.seller()?.name || this.listing()?.sellerName || 'Seller';
  });

  sellerDisplayAvatar = computed(() => {
    return this.seller()?.avatarUrl || this.listing()?.sellerAvatar || '/images/profile.png';
  });

  sellerJoinedDate = computed(() => {
    const raw = this.seller()?.joinedAt;
    if (!raw) return null;
    if (typeof (raw as any).toDate === 'function') return (raw as any).toDate() as Date;
    if (raw instanceof Date) return raw;
    return new Date(raw as any);
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('id');
        if (id) {
          this.loadItem(id);
        } else {
          this.loading.set(false);
          this.notFound.set(true);
        }
      });
  }

  private async loadItem(listingId: string): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);
    this.errorMessage.set('');
    this.actionFeedback.set('');
    this.actionError.set('');
    this.buyRequested.set(false);

    try {
      await auth.authStateReady();

      const item = await this.listingService.getListingById(listingId, true);
      if (!item) {
        this.listing.set(null);
        this.notFound.set(true);
        return;
      }

      this.listing.set(item);

      const [sellerProfile, saved] = await Promise.all([
        this.userService.getUserProfile(item.sellerId).catch(() => null),
        this.wishlistService.isWishlisted(listingId).catch(() => false),
      ]);

      this.seller.set(sellerProfile);
      this.wishlisted.set(saved);
    } catch (err) {
      console.error('Failed to load item details:', err);
      this.errorMessage.set('Unable to load item details. Please try again.');
    } finally {
      this.loading.set(false);
    }
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/home']);
    }
  }

  async onToggleWishlist(): Promise<void> {
    const item = this.listing();
    if (!item?.id || this.togglingWishlist()) return;

    if (!this.authService.getCurrentUserId()) {
      await this.router.navigate(['/login']);
      return;
    }

    this.togglingWishlist.set(true);
    this.actionError.set('');
    try {
      const added = await this.wishlistService.toggleWishlist(item.id);
      this.wishlisted.set(added);
    } catch (err: any) {
      this.actionError.set(err?.message || 'Could not update wishlist.');
    } finally {
      this.togglingWishlist.set(false);
    }
  }

  async onBuy(): Promise<void> {
    const item = this.listing();
    if (!item || this.buying() || this.buyRequested() || item.status === 'Sold') return;

    if (!this.authService.getCurrentUserId()) {
      await this.router.navigate(['/login']);
      return;
    }

    this.buying.set(true);
    this.actionError.set('');
    this.actionFeedback.set('');

    try {
      await this.purchaseService.createBuyRequest(item);
      this.buyRequested.set(true);
      this.actionFeedback.set('Buy request sent! The seller has been notified.');
    } catch (err: any) {
      this.actionError.set(err?.message || 'Unable to send buy request.');
    } finally {
      this.buying.set(false);
    }
  }

  async onContactSeller(): Promise<void> {
    const item = this.listing();
    if (!item || this.startingChat()) return;

    if (!this.authService.getCurrentUserId()) {
      await this.router.navigate(['/login']);
      return;
    }

    this.startingChat.set(true);
    this.actionError.set('');

    try {
      const conversationId = await this.chatService.startOrGetConversation(item);
      await this.router.navigate(['/messages'], {
        queryParams: { chatId: conversationId },
      });
    } catch (err: any) {
      this.actionError.set(err?.message || 'Unable to start conversation.');
    } finally {
      this.startingChat.set(false);
    }
  }

  onListingImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/chair.png')) {
      img.src = '/images/chair.png';
    }
  }

  onAvatarError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/profile.png')) {
      img.src = '/images/profile.png';
    }
  }
}
