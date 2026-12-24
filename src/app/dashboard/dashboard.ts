import {
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { AccountLayout } from '../shared/account-layout/account-layout';
import {
  AnalyticsService,
  AuthService,
  DashboardPeriod,
  SellerDashboardStats,
} from '../core/services';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  imports: [AccountLayout, DecimalPipe, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnDestroy {
  private analyticsService = inject(AnalyticsService);
  private authService = inject(AuthService);

  @ViewChild('statusCanvas') statusCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('weeklyCanvas') weeklyCanvas?: ElementRef<HTMLCanvasElement>;

  private statusChart?: Chart;
  private weeklyChart?: Chart;

  selectedPeriod = signal<DashboardPeriod>('30d');
  loading = signal<boolean>(true);

  stats = signal<SellerDashboardStats>({
    activeListings: 0,
    itemsSold: 0,
    totalViews: 0,
    totalSaves: 0,
    statusBreakdown: {
      soldCount: 0,
      availableCount: 0,
      soldPercent: 0,
      availablePercent: 0,
    },
    weeklySalesChart: {
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      values: [0, 0, 0, 0],
    },
    topListings: [],
  });

  constructor() {
    effect(() => {
      const user = this.authService.currentFirebaseUser();
      const period = this.selectedPeriod();

      if (!user) {
        this.loading.set(false);
        setTimeout(() => this.renderCharts(), 0);
        return;
      }

      this.loadDashboard(period);
    });
  }

  onPeriodChange(period: DashboardPeriod): void {
    this.selectedPeriod.set(period);
  }

  private async loadDashboard(period: DashboardPeriod): Promise<void> {
    this.loading.set(true);

    try {
      const data = await this.analyticsService.getSellerDashboardStats(period);
      this.stats.set(data);
    } catch (err) {
      console.error('Failed to load seller dashboard stats:', err);
    } finally {
      this.loading.set(false);
      setTimeout(() => this.renderCharts(), 0);
    }
  }

  private renderCharts(): void {
    this.renderStatusDonut();
    this.renderWeeklyBarChart();
  }

  private renderStatusDonut(): void {
    if (!this.statusCanvas) return;
    this.statusChart?.destroy();

    const { soldPercent, availablePercent } = this.stats().statusBreakdown;
    const hasData = soldPercent > 0 || availablePercent > 0;

    this.statusChart = new Chart(this.statusCanvas.nativeElement, {
      type: 'doughnut',
      data: {
        labels: ['Sold', 'Available'],
        datasets: [
          {
            data: hasData ? [soldPercent, availablePercent] : [0, 100],
            backgroundColor: ['#225c4b', '#b9ccb8'],
            borderWidth: 0,
            hoverOffset: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '78%',
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: hasData,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${ctx.parsed}%`,
            },
          },
        },
      },
    });
  }

  private renderWeeklyBarChart(): void {
    if (!this.weeklyCanvas) return;
    this.weeklyChart?.destroy();

    const { labels, values } = this.stats().weeklySalesChart;
    const peakValue = Math.max(...values, 0);
    const barColors = values.map((val) =>
      val === peakValue && val > 0 ? '#225c4b' : '#b9ccb8'
    );

    this.weeklyChart = new Chart(this.weeklyCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: barColors,
            borderRadius: { topLeft: 6, topRight: 6 },
            borderSkipped: false,
            barThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.y} items sold`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: '#e4e8e1' },
            ticks: {
              color: '#77827d',
              font: { family: 'Inter', size: 11 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: {
              color: '#ecefe9',
            },
            ticks: {
              stepSize: 2,
              color: '#77827d',
              font: { family: 'Inter', size: 11 },
            },
          },
        },
      },
    });
  }

  ngOnDestroy(): void {
    this.statusChart?.destroy();
    this.weeklyChart?.destroy();
  }
}