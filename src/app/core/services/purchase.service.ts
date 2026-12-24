import { Injectable, inject } from '@angular/core';
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../config/firebase.config';
import { Listing, Purchase } from '../models';
import { AuthService } from './auth.service';
import { UserService } from './user.service';
import { WishlistService } from './wishlist.service';
import { NotificationService } from './notification.service';

@Injectable({
  providedIn: 'root'
})
export class PurchaseService {
  private authService = inject(AuthService);
  private userService = inject(UserService);
  private wishlistService = inject(WishlistService);
  private notificationService = inject(NotificationService);

  private readonly purchasesCollection = collection(db, 'purchases');

  async createBuyRequest(listing: Listing): Promise<string> {
    const buyer = this.authService.currentUserProfile();
    if (!buyer) {
      throw new Error('You must be logged in to buy an item.');
    }
    if (!listing.id) {
      throw new Error('Invalid listing ID.');
    }
    if (buyer.uid === listing.sellerId) {
      throw new Error('You cannot buy your own listing.');
    }
    if (listing.status === 'Sold') {
      throw new Error('This item has already been sold.');
    }

    const newPurchase: Omit<Purchase, 'id'> = {
      listingId: listing.id,
      listingTitle: listing.title,
      listingPhoto: listing.photoUrl,
      price: listing.price,
      buyerId: buyer.uid,
      buyerName: buyer.name,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      status: 'Pending',
      hasReviewed: false,
      createdAt: serverTimestamp() as any,
      completedAt: null
    };

    const purchaseRef = await addDoc(this.purchasesCollection, newPurchase);

    await this.notificationService.createNotification({
      userId: listing.sellerId,
      type: 'BUY_REQUEST',
      title: `Buy request from ${buyer.name}`,
      body: `${buyer.name} requested to buy the ${listing.title}`,
      referenceId: listing.id,
      purchaseId: purchaseRef.id
    });

    return purchaseRef.id;
  }

  async respondToBuyRequest(
    purchaseId: string,
    decision: 'Complete' | 'Rejected',
    notificationId?: string
  ): Promise<void> {
    const purchaseRef = doc(db, 'purchases', purchaseId);
    const purchaseSnap = await getDoc(purchaseRef);

    if (!purchaseSnap.exists()) {
      throw new Error('Purchase request not found.');
    }

    const purchase = purchaseSnap.data() as Purchase;

    await updateDoc(purchaseRef, {
      status: decision,
      ...(decision === 'Complete' ? { completedAt: serverTimestamp() } : {})
    });

    if (notificationId) {
      await this.notificationService.markActionHandled(notificationId);
    }

    if (decision === 'Complete') {
      const listingRef = doc(db, 'listings', purchase.listingId);
      await updateDoc(listingRef, {
        status: 'Sold',
        soldAt: serverTimestamp()
      });

      await this.userService.adjustUserCount(purchase.sellerId, 'itemsSoldCount', 1);

      const wishlisterIds = await this.wishlistService.getWishlisterIds(purchase.listingId);
      for (const userId of wishlisterIds) {
        if (userId !== purchase.buyerId) {
          await this.notificationService.createNotification({
            userId,
            type: 'ITEM_SOLD',
            title: 'A good find you saved has sold',
            body: `The ${purchase.listingTitle} has sold`,
            referenceId: purchase.listingId
          });
        }
      }
    }
  }

  async getMyPurchases(): Promise<Purchase[]> {
    const uid = this.authService.getCurrentUserId();
    if (!uid) return [];

    const q = query(this.purchasesCollection, where('buyerId', '==', uid));
    const snapshot = await getDocs(q);

    const purchases: Purchase[] = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Purchase, 'id'>)
    }));

    purchases.sort((a, b) => {
      const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
      const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
      return timeB - timeA;
    });

    return purchases;
  }
}