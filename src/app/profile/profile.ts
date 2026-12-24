import { DatePipe, DecimalPipe, Location } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { auth } from '../core/config/firebase.config';
import { Listing, Review, UserProfile } from '../core/models';
import { AuthService, ListingService, ReviewService, UserService } from '../core/services';
import { AccountLayout } from '../shared/account-layout/account-layout';

@Component({
  selector: 'app-profile',
  imports: [AccountLayout, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private destroyRef = inject(DestroyRef);

  private authService = inject(AuthService);
  private userService = inject(UserService);
  private listingService = inject(ListingService);
  private reviewService = inject(ReviewService);

  profile = signal<UserProfile | null>(null);
  reviews = signal<Review[]>([]);
  listings = signal<Listing[]>([]);

  loading = signal<boolean>(true);
  notFound = signal<boolean>(false);
  requiresLogin = signal<boolean>(false);
  errorMessage = signal<string>('');
  loggingOut = signal<boolean>(false);

  routeUserId = signal<string | null>(null);

  isOwnProfile = computed(() => {
    const paramId = this.routeUserId();
    const currentUid = this.authService.currentFirebaseUser()?.uid ?? this.authService.getCurrentUserId();
    if (!paramId) return true;
    return Boolean(currentUid && paramId === currentUid);
  });

  showSidebar = computed(() => !this.routeUserId());

  joinedDate = computed(() => this.toDate(this.profile()?.joinedAt));

  computedAverageRating = computed(() => {
    const p = this.profile();
    if (p && p.reviewsCount > 0) return p.ratingAvg;
    const list = this.reviews();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, r) => acc + (r.rating || 0), 0);
    return Number((sum / list.length).toFixed(1));
  });

  computedReviewsCount = computed(() => {
    const p = this.profile();
    const list = this.reviews();
    return Math.max(p?.reviewsCount ?? 0, list.length);
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const id = params.get('id');
        this.routeUserId.set(id);
        this.loadProfile(id);
      });
  }

  private async loadProfile(paramId: string | null): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);
    this.requiresLogin.set(false);
    this.errorMessage.set('');

    try {
      await auth.authStateReady();

      const targetUid = paramId || this.authService.getCurrentUserId();
      if (!targetUid) {
        this.profile.set(null);
        this.reviews.set([]);
        this.listings.set([]);
        this.requiresLogin.set(true);
        return;
      }

      const [userProfile, userReviews, userListings] = await Promise.all([
        this.userService.getUserProfile(targetUid),
        this.reviewService.getReviewsForUser(targetUid).catch(() => []),
        this.listingService.getListingsBySeller(targetUid).catch(() => []),
      ]);

      if (!userProfile) {
        this.profile.set(null);
        this.notFound.set(true);
        return;
      }

      this.profile.set(userProfile);
      this.reviews.set(userReviews);
      this.listings.set(userListings);
    } catch (err) {
      console.error('Failed to load profile:', err);
      this.errorMessage.set('Unable to load profile right now. Please try again.');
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

  async onLogout(): Promise<void> {
    if (this.loggingOut()) return;
    this.loggingOut.set(true);
    try {
      await this.authService.logout();
      await this.router.navigate(['/login']);
    } catch (err) {
      console.error('Logout failed:', err);
    } finally {
      this.loggingOut.set(false);
    }
  }

  onOpenListing(item: Listing): void {
    if (!item.id) return;
    this.router.navigate(['/item-details', item.id]);
  }

  toDate(value: any): Date | null {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  onAvatarError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/profile.png')) {
      img.src = '/images/profile.png';
    }
  }

  onListingImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith('/images/chair.png')) {
      img.src = '/images/chair.png';
    }
  }
}
