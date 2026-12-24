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
import { Purchase, Review, UserProfile } from '../models';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private authService = inject(AuthService);
  private readonly reviewsCollection = collection(db, 'reviews');

  async submitReview(purchaseId: string, rating: number, comment: string): Promise<string> {
    const reviewer = this.authService.currentUserProfile();
    if (!reviewer) {
      throw new Error('You must be logged in to submit a review.');
    }
    if (rating < 1 || rating > 5) {
      throw new Error('Rating must be between 1 and 5 stars.');
    }

    const purchaseRef = doc(db, 'purchases', purchaseId);
    const purchaseSnap = await getDoc(purchaseRef);

    if (!purchaseSnap.exists()) {
      throw new Error('Purchase not found.');
    }

    const purchase = purchaseSnap.data() as Purchase;

    if (purchase.buyerId !== reviewer.uid) {
      throw new Error('You can only review your own purchases.');
    }
    if (purchase.status !== 'Complete') {
      throw new Error('You can only review completed purchases.');
    }
    if (purchase.hasReviewed) {
      throw new Error('You have already reviewed this purchase.');
    }

    const newReview: Omit<Review, 'id'> = {
      purchaseId,
      listingId: purchase.listingId,
      reviewerId: reviewer.uid,
      reviewerName: reviewer.name,
      reviewerAvatar: reviewer.avatarUrl,
      targetUserId: purchase.sellerId,
      rating: Number(rating),
      comment: comment.trim(),
      createdAt: serverTimestamp() as any
    };

    const reviewRef = await addDoc(this.reviewsCollection, newReview);

    await updateDoc(purchaseRef, { hasReviewed: true });

    const sellerRef = doc(db, 'users', purchase.sellerId);
    const sellerSnap = await getDoc(sellerRef);

    if (sellerSnap.exists()) {
      const seller = sellerSnap.data() as UserProfile;
      const oldCount = seller.reviewsCount || 0;
      const oldAvg = seller.ratingAvg || 0;

      const newCount = oldCount + 1;
      const newAvg = Number((((oldAvg * oldCount) + Number(rating)) / newCount).toFixed(1));

      await updateDoc(sellerRef, {
        reviewsCount: newCount,
        ratingAvg: newAvg
      });
    }

    return reviewRef.id;
  }

  async getReviewsForUser(targetUserId: string): Promise<Review[]> {
    const q = query(this.reviewsCollection, where('targetUserId', '==', targetUserId));
    const snapshot = await getDocs(q);

    const reviews: Review[] = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Review, 'id'>)
    }));

    reviews.sort((a, b) => {
      const timeA = (a.createdAt as any)?.toMillis?.() ?? 0;
      const timeB = (b.createdAt as any)?.toMillis?.() ?? 0;
      return timeB - timeA;
    });

    return reviews;
  }
}