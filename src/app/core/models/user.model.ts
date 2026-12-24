import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  avatarUrl: string;
  aboutMe: string;
  contactInfo?: string;
  joinedAt: Timestamp | Date;
  ratingAvg: number;            
  reviewsCount: number;
  itemsSoldCount: number;
  listingsCount: number;
}