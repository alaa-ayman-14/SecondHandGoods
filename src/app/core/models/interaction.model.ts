import { Timestamp } from 'firebase/firestore';
import { ListingStatus } from './listing.model';

export interface WishlistItem {
  id?: string;
  userId: string;
  listingId: string;
  savedAt: Timestamp | Date;
}

export interface Conversation {
  id?: string;
  listingId: string;
  listingTitle: string;
  listingPhoto: string;
  listingPrice: number;
  listingStatus: ListingStatus;
  buyerId: string;
  buyerName: string;
  buyerAvatar: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  lastMessage: string;
  lastMessageAt: Timestamp | Date;
  unreadBy: string | null;
}

export interface ChatMessage {
  id?: string;
  senderId: string;
  text: string;
  isRead: boolean;
  createdAt: Timestamp | Date;
}

export interface Review {
  id?: string;
  purchaseId: string;
  listingId: string;
  reviewerId: string;
  reviewerName: string;
  reviewerAvatar: string;
  targetUserId: string;
  rating: number;
  comment: string;
  createdAt: Timestamp | Date;
}

export type NotificationType =
  | 'NEW_MESSAGE'
  | 'BUY_REQUEST'
  | 'PRICE_DROP'
  | 'ITEM_SOLD';

export interface AppNotification {
  id?: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceId: string;
  purchaseId?: string;
  actionHandled?: boolean;
  isRead: boolean;
  createdAt: Timestamp | Date;
}