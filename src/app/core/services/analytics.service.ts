import { Injectable, inject } from '@angular/core';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../config/firebase.config';
import { Listing, Purchase } from '../models';
import { AuthService } from './auth.service';

export type DashboardPeriod = '7d' | '30d' | 'all';

export interface SellerDashboardStats {
  activeListings: number;
  itemsSold: number;
  totalViews: number;
  totalSaves: number;
  statusBreakdown: {
    soldCount: number;
    availableCount: number;
    soldPercent: number;
    availablePercent: number;
  };
  weeklySalesChart: {
    labels: string[];
    values: number[];
  };
  topListings: Listing[];
}

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  private authService = inject(AuthService);

  async getSellerDashboardStats(period: DashboardPeriod = '30d'): Promise<SellerDashboardStats> {
    const sellerId = this.authService.getCurrentUserId();
    if (!sellerId) {
      throw new Error('You must be logged in to view seller analytics.');
    }

    const listingsQuery = query(
      collection(db, 'listings'),
      where('sellerId', '==', sellerId)
    );
    const listingsSnap = await getDocs(listingsQuery);
    const allListings: Listing[] = listingsSnap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Listing, 'id'>)
    }));

    const salesQuery = query(
      collection(db, 'purchases'),
      where('sellerId', '==', sellerId),
      where('status', '==', 'Complete')
    );
    const salesSnap = await getDocs(salesQuery);
    const completedSales: Purchase[] = salesSnap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...(docSnap.data() as Omit<Purchase, 'id'>)
    }));

    const now = Date.now();
    const cutoffMs =
      period === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : period === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

    const filteredSales = completedSales.filter((sale) => {
      if (period === 'all') return true;
      const saleTime = this.toMillis(sale.completedAt ?? sale.createdAt);
      return saleTime >= cutoffMs;
    });

    const activeListings = allListings.filter((item) => item.status === 'Available').length;
    const totalSoldOverall = allListings.filter((item) => item.status === 'Sold').length;
    const totalViews = allListings.reduce((sum, item) => sum + (item.views || 0), 0);
    const totalSaves = allListings.reduce((sum, item) => sum + (item.saves || 0), 0);

    const totalListings = activeListings + totalSoldOverall;
    const soldPercent = totalListings > 0 ? Math.round((totalSoldOverall / totalListings) * 100) : 0;
    const availablePercent = totalListings > 0 ? 100 - soldPercent : 0;

    const weeklyCounts = [0, 0, 0, 0];
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;

    for (const sale of completedSales) {
      const saleTime = this.toMillis(sale.completedAt ?? sale.createdAt);
      if (!saleTime) continue;

      const ageMs = now - saleTime;
      if (ageMs >= 0 && ageMs < oneWeekMs) {
        weeklyCounts[3]++;
      } else if (ageMs >= oneWeekMs && ageMs < 2 * oneWeekMs) {
        weeklyCounts[2]++;
      } else if (ageMs >= 2 * oneWeekMs && ageMs < 3 * oneWeekMs) {
        weeklyCounts[1]++;
      } else if (ageMs >= 3 * oneWeekMs && ageMs < 4 * oneWeekMs) {
        weeklyCounts[0]++;
      }
    }

    const topListings = [...allListings]
      .sort((a, b) => (b.views + b.saves) - (a.views + a.saves))
      .slice(0, 5);

    return {
      activeListings,
      itemsSold: filteredSales.length,
      totalViews,
      totalSaves,
      statusBreakdown: {
        soldCount: totalSoldOverall,
        availableCount: activeListings,
        soldPercent,
        availablePercent
      },
      weeklySalesChart: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
        values: weeklyCounts
      },
      topListings
    };
  }

  private toMillis(timestamp: any): number {
    if (!timestamp) return 0;
    if (typeof timestamp.toMillis === 'function') return timestamp.toMillis();
    if (timestamp instanceof Date) return timestamp.getTime();
    return 0;
  }
}