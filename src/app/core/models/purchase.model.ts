import { Timestamp } from 'firebase/firestore';

export type PurchaseStatus = 'Pending' | 'Complete' | 'Rejected';

export interface Purchase {
  id?: string;
  listingId: string;
  listingTitle: string;
  listingPhoto: string;
  price: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  status: PurchaseStatus;
  hasReviewed: boolean;
  createdAt: Timestamp | Date;
  completedAt?: Timestamp | Date | null;
}