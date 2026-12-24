import { Component, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';

import {
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators
} from '@angular/forms';

import { AccountLayout } from '../shared/account-layout/account-layout';

import { auth } from '../core/config/firebase.config';
import { AuthService } from '../core/services/auth.service';
import { ListingService } from '../core/services/listing.service';
import { ImageUploadService } from '../core/services/image-upload.service';

import {
  ListingCategory,
  ListingCondition
} from '../core/models';

@Component({
  selector: 'app-create-listing',
  imports: [ReactiveFormsModule, AccountLayout],
  templateUrl: './create-listing.html',
  styleUrl: './create-listing.scss',
})
export class CreateListing {

  images: string[] = [];
  selectedFiles: File[] = [];

  photoError = false;
  errorMessage = '';
  isLoading = false;

  categories: ListingCategory[] = [
    'Furniture',
    'Electronics',
    'Home & living',
    'Fashion',
    'Sports & outdoors',
    'Books & hobbies',
    'Others'
  ];

  conditions: ListingCondition[] = [
    'New',
    'Like new',
    'Excellent condition',
    'Good condition',
    'Fair condition'
  ];

  constructor(
    private cdr: ChangeDetectorRef,
    private authService: AuthService,
    private listingService: ListingService,
    private imageUploadService: ImageUploadService,
    private router: Router
  ) {}

  listingForm = new FormGroup({

    title: new FormControl('', [
      Validators.required
    ]),

    category: new FormControl('', [
      Validators.required
    ]),

    condition: new FormControl('', [
      Validators.required
    ]),

    price: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01)
    ]),

    location: new FormControl('', [
      Validators.required
    ]),

    description: new FormControl('', [
      Validators.required
    ])

  });

  onImagesChange(event: Event) {

    const input = event.target as HTMLInputElement;

    if (this.isLoading) return;

    const file = input.files?.[0];

    if (!file) return;

    input.value = '';

    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please select a valid image.';
      return;
    }

    this.errorMessage = '';

    const reader = new FileReader();

    reader.onload = () => {

      this.images = [reader.result as string];
      this.selectedFiles = [file];

      this.photoError = false;
      this.cdr.markForCheck();

    };

    reader.readAsDataURL(file);

  }

  removeImage(index: number) {

    if (this.isLoading) return;

    this.images.splice(index, 1);
    this.selectedFiles.splice(index, 1);

  }

  async onAddItem() {

    if (this.isLoading) return;

    this.photoError = this.selectedFiles.length === 0;

    if (this.listingForm.invalid || this.photoError) {

      this.listingForm.markAllAsTouched();
      return;

    }

    const values = this.listingForm.getRawValue();

    const category = values.category as ListingCategory;
    const condition = values.condition as ListingCondition;

    if (
      !values.title?.trim() ||
      !values.location?.trim() ||
      !values.description?.trim()
    ) {
      this.errorMessage = 'Please complete all required fields.';
      return;
    }

    if (
      !this.categories.includes(category) ||
      !this.conditions.includes(condition)
    ) {
      this.errorMessage = 'Please select a valid category and condition.';
      return;
    }

    if (
      values.price === null ||
      !Number.isFinite(values.price) ||
      values.price < 0.01
    ) {
      this.errorMessage = 'Please enter a valid price.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    try {

      await auth.authStateReady();

      const userId = this.authService.getCurrentUserId();
      const profile = this.authService.currentUserProfile();

      if (!userId) {
        this.errorMessage = 'Please log in first.';
        return;
      }

      if (!profile || profile.uid !== userId) {
        this.errorMessage =
          'Your profile is not ready. Please try again.';
        return;
      }

      const photoUrl =
        await this.imageUploadService.uploadImage(
          this.selectedFiles[0]
        );

      await this.listingService.createListing({

        title: values.title.trim(),
        category: category,
        condition: condition,
        price: values.price,
        location: values.location.trim(),
        description: values.description.trim(),
        photoUrl: photoUrl

      });

      await this.router.navigate(['/my-listings']);

    } catch (error) {

      this.errorMessage =
        'Unable to add item. Check My Listings before trying again.';

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}