import { Timestamp } from 'firebase/firestore';

export type ListingCategory =
  | 'Furniture'
  | 'Electronics'
  | 'Home & living'
  | 'Fashion'
  | 'Sports & outdoors'
  | 'Books & hobbies'
  | 'Others';

export type ListingCondition =
  | 'New'
  | 'Like new'
  | 'Excellent condition'
  | 'Good condition'
  | 'Fair condition';

export type ListingStatus = 'Available' | 'Sold';

export interface Listing {
  id?: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  location: string;
  photoUrl: string;
  contactInfo?: string;
  status: ListingStatus;
  views: number;               
  saves: number;                
  createdAt: Timestamp | Date;
  soldAt?: Timestamp | Date | null;
}

export interface ListingFilters {
  search?: string;
  category?: ListingCategory | 'All finds';
  location?: string;
  minPrice?: number;
  maxPrice?: number;
}