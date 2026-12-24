import { Injectable, inject } from '@angular/core';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  updateDoc,
  query,
  where,
  increment,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../config/firebase.config';
import { Listing, WishlistItem } from '../models';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class WishlistService {
  private authService = inject(AuthService);
  private readonly wishlistCollection = collection(db, 'wishlist');

  async toggleWishlist(listingId: string): Promise<boolean> {
    const uid = this.authService.getCurrentUserId();
    if (!uid) {
      throw new Error('You must be logged in to save items to your wishlist.');
    }

    const wishlistDocId = `${uid}_${listingId}`;
    const wishlistRef = doc(db, 'wishlist', wishlistDocId);
    const listingRef = doc(db, 'listings', listingId);
    const existing = await getDoc(wishlistRef);

    if (existing.exists()) {
      await deleteDoc(wishlistRef);
      await updateDoc(listingRef, { saves: increment(-1) });
      return false;
    } else {
      const item: Omit<WishlistItem, 'id'> = {
        userId: uid,
        listingId,
        savedAt: serverTimestamp() as any
      };
      await setDoc(wishlistRef, item);
      await updateDoc(listingRef, { saves: increment(1) });
      return true;
    }
  }

  async isWishlisted(listingId: string): Promise<boolean> {
    const uid = this.authService.getCurrentUserId();
    if (!uid) return false;
    const wishlistRef = doc(db, 'wishlist', `${uid}_${listingId}`);
    const snap = await getDoc(wishlistRef);
    return snap.exists();
  }

  async getUserWishlist(): Promise<Listing[]> {
    const uid = this.authService.getCurrentUserId();
    if (!uid) return [];

    const q = query(this.wishlistCollection, where('userId', '==', uid));
    const snapshot = await getDocs(q);
    const listings: Listing[] = [];

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data() as WishlistItem;
      const listingSnap = await getDoc(doc(db, 'listings', data.listingId));
      if (listingSnap.exists()) {
        listings.push({
          id: listingSnap.id,
          ...(listingSnap.data() as Omit<Listing, 'id'>)
        });
      }
    }

    return listings;
  }

  async getWishlisterIds(listingId: string): Promise<string[]> {
    const q = query(this.wishlistCollection, where('listingId', '==', listingId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => (d.data() as WishlistItem).userId);
  }
}