import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators
} from '@angular/forms';

import { AccountLayout } from '../shared/account-layout/account-layout';

import { auth } from '../core/config/firebase.config';
import { AuthService } from '../core/services/auth.service';
import { PurchaseService } from '../core/services/purchase.service';
import { ReviewService } from '../core/services/review.service';

@Component({
  selector: 'app-rate-feedback',
  imports: [ReactiveFormsModule, RouterLink, AccountLayout],
  templateUrl: './rate-feedback.html',
  styleUrl: './rate-feedback.scss',
})
export class RateFeedback implements OnInit {

  sellerName = '';
  purchaseId = '';

  errorMessage = '';
  isLoading = false;
  isInitializing = true;
  canReview = false;

  stars = [1, 2, 3, 4, 5];
  hoveredRating = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private purchaseService: PurchaseService,
    private reviewService: ReviewService,
    private cdr: ChangeDetectorRef
  ) {}

  reviewForm = new FormGroup({

    rating: new FormControl(5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5)
    ]),

    feedback: new FormControl('', [
      Validators.required
    ])

  });

  setRating(value: number) {
    if (!this.canReview || this.isLoading || this.isInitializing) {
      return;
    }
    this.reviewForm.controls.rating.setValue(value);
    this.reviewForm.controls.rating.markAsTouched();
  }

  setHoveredRating(value: number) {
    if (!this.canReview || this.isLoading || this.isInitializing) {
      return;
    }
    this.hoveredRating = value;
  }

  clearHoveredRating() {
    this.hoveredRating = 0;
  }

  async ngOnInit() {

    try {

      await auth.authStateReady();

      if (!this.authService.getCurrentUserId()) {
        this.errorMessage = 'Please log in first.';
        return;
      }

      this.purchaseId =
        this.route.snapshot.queryParamMap.get('purchaseId') || '';

      if (!this.purchaseId) {
        this.errorMessage = 'No purchase selected.';
        return;
      }

      const purchases =
        await this.purchaseService.getMyPurchases();

      const purchase = purchases.find(
        item => item.id === this.purchaseId
      );

      if (!purchase) {
        this.errorMessage = 'Purchase not found.';
        return;
      }

      this.sellerName = purchase.sellerName;

      if (purchase.status !== 'Complete') {
        this.errorMessage =
          'You can only review completed purchases.';
        return;
      }

      if (purchase.hasReviewed) {
        this.errorMessage =
          'You have already reviewed this purchase.';
        return;
      }

      this.canReview = true;

    } catch (error) {

      this.errorMessage = 'Unable to load purchase details.';

    } finally {

      this.isInitializing = false;
      this.cdr.markForCheck();

    }

  }

  async onSubmitReview() {

    if (this.isLoading || this.isInitializing || !this.canReview) {
      return;
    }

    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    const rating = this.reviewForm.controls.rating.value!;
    const feedback = this.reviewForm.controls.feedback.value!.trim();

    if (!feedback) {
      this.errorMessage = 'Feedback is required.';
      this.isLoading = false;
      return;
    }

    try {

      await this.reviewService.submitReview(
        this.purchaseId,
        rating,
        feedback
      );

      this.canReview = false;

      await this.router.navigate(['/my-purchases']);

    } catch (error) {

      this.errorMessage =
        'Unable to confirm the review. Check My Purchases before trying again.';

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}