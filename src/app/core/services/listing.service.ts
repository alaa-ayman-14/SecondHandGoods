import { Injectable, inject } from '@angular/core';
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  increment,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../config/firebase.config';
import {
  Listing,
  ListingFilters,
  ListingCategory,
  ListingCondition
} from '../models';
import { AuthService } from './auth.service';
import { UserService } from './user.service';

import { WishlistService } from './wishlist.service';
import { NotificationService } from './notification.service';

export interface CreateListingInput {
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  location: string;
  photoUrl: string;
  contactInfo?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ListingService {
  private authService = inject(AuthService);
  private userService = inject(UserService);
  private wishlistService = inject(WishlistService);
  private notificationService = inject(NotificationService);
  private readonly listingsCollection = collection(db, 'listings');

  async createListing(input: CreateListingInput): Promise<string> {
    const currentUser = this.authService.currentUserProfile();
    if (!currentUser) {
      throw new Error('You must be logged in to create a listing.');
    }

    const newListing: Omit<Listing, 'id'> = {
      sellerId: currentUser.uid,
      sellerName: currentUser.name,
      sellerAvatar: currentUser.avatarUrl,
      title: input.title.trim(),
      description: input.description.trim(),
      price: Number(input.price),
      category: input.category,
      condition: input.condition,
      location: input.location.trim(),
      photoUrl: input.photoUrl,
      contactInfo: input.contactInfo?.trim() || '',
      status: 'Available',
      views: 0,
      saves: 0,
      createdAt: serverTimestamp() as any,
      soldAt: null
    };

    const docRef = await addDoc(this.listingsCollection, newListing);
    await this.userService.adjustUserCount(currentUser.uid, 'listingsCount', 1);
    return docRef.id;
  }

  async getAvailableListings(filters?: ListingFilters): Promise<Listing[]> {
    const q = query(this.listingsCollection, where('status', '==', 'Available'));
    const snapshot = await getDocs(q);

    let listings: Listing[] = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Listing, 'id'>)
    }));

    listings.sort((a, b) => {
      const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
      const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
      return timeB - timeA;
    });

    if (!filters) {
      return listings;
    }

    if (filters.category && filters.category !== 'All finds') {
      listings = listings.filter((item) => item.category === filters.category);
    }

    if (filters.location && filters.location.trim() !== '') {
      const locQuery = filters.location.toLowerCase().trim();
      listings = listings.filter((item) =>
        item.location.toLowerCase().includes(locQuery)
      );
    }

    if (filters.minPrice !== undefined && filters.minPrice !== null) {
      listings = listings.filter((item) => item.price >= filters.minPrice!);
    }
    if (filters.maxPrice !== undefined && filters.maxPrice !== null) {
      listings = listings.filter((item) => item.price <= filters.maxPrice!);
    }

    if (filters.search && filters.search.trim() !== '') {
      const keyword = filters.search.toLowerCase().trim();
      listings = listings.filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.description.toLowerCase().includes(keyword)
      );
    }
    return listings;
  }

  async getListingById(listingId: string, trackView: boolean = false): Promise<Listing | null> {
    const listingRef = doc(db, 'listings', listingId);
    const snapshot = await getDoc(listingRef);

    if (!snapshot.exists()) {
      return null;
    }

    const listing: Listing = {
      id: snapshot.id,
      ...(snapshot.data() as Omit<Listing, 'id'>)
    };

    const currentUid = this.authService.getCurrentUserId();
    if (trackView && currentUid !== listing.sellerId) {
      await updateDoc(listingRef, { views: increment(1) });
      listing.views += 1;
    }
    return listing;
  }

  async getListingsBySeller(sellerId: string): Promise<Listing[]> {
    const q = query(this.listingsCollection, where('sellerId', '==', sellerId));
    const snapshot = await getDocs(q);

    const listings: Listing[] = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Listing, 'id'>)
    }));

    listings.sort((a, b) => {
      const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
      const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
      return timeB - timeA;
    });
    return listings;
  }

  async updateListing(
    listingId: string,
    updates: Partial<CreateListingInput>
  ): Promise<{ priceDropped: boolean; oldPrice: number; newPrice: number; title: string }> {
    const listingRef = doc(db, 'listings', listingId);
    const existingSnap = await getDoc(listingRef);

    if (!existingSnap.exists()) {
      throw new Error('Listing not found.');
    }

    const existingData = existingSnap.data() as Listing;
    const oldPrice = existingData.price;
    const newPrice = updates.price !== undefined ? Number(updates.price) : oldPrice;

    await updateDoc(listingRef, {
      ...updates,
      price: newPrice
    });
    if (newPrice < oldPrice) {
        const itemTitle = updates.title ?? existingData.title;
        const wishlisterIds = await this.wishlistService.getWishlisterIds(listingId);
      
        for (const userId of wishlisterIds) {
          await this.notificationService.createNotification({
            userId,
            type: 'PRICE_DROP',
            title: 'A good find you saved just got better',
            body: `${itemTitle} dropped from $${oldPrice} to $${newPrice}.`,
            referenceId: listingId
          });
        }
      }
    return {
      priceDropped: newPrice < oldPrice,
      oldPrice,
      newPrice,
      title: updates.title ?? existingData.title
    };
  }

  async deleteListing(listingId: string): Promise<void> {
    const currentUid = this.authService.getCurrentUserId();
    if (!currentUid) {
      throw new Error('You must be logged in to delete a listing.');
    }

    const listingRef = doc(db, 'listings', listingId);
    const snapshot = await getDoc(listingRef);

    if (!snapshot.exists()) {
      return;
    }

    const listing = snapshot.data() as Listing;
    if (listing.sellerId !== currentUid) {
      throw new Error('You can only delete your own listings.');
    }

    await deleteDoc(listingRef);
    await this.userService.adjustUserCount(currentUid, 'listingsCount', -1);
  }
}