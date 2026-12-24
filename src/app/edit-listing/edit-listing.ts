import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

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
  selector: 'app-edit-listing',
  imports: [ReactiveFormsModule, AccountLayout],
  templateUrl: './edit-listing.html',
  styleUrl: './edit-listing.scss',
})
export class EditListing implements OnInit {

  productImage = '/images/chair.png';
  originalImage = '';

  selectedFile: File | null = null;

  listingId = '';
  sellerId = '';

  errorMessage = '';
  isLoading = false;
  isInitializing = true;
  canEdit = false;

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
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private listingService: ListingService,
    private imageUploadService: ImageUploadService
  ) {}

  editListingForm = new FormGroup({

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
      Validators.min(1),
      Validators.pattern('^[0-9]+$')
    ]),

    location: new FormControl('', [
      Validators.required
    ]),

    description: new FormControl('', [
      Validators.required
    ])

  });

  async ngOnInit() {

    try {

      await auth.authStateReady();

      const userId = this.authService.getCurrentUserId();

      if (!userId) {
        this.errorMessage = 'Please log in first.';
        return;
      }

      this.listingId =
        this.route.snapshot.queryParamMap.get('id') || '';

      if (!this.listingId) {
        this.errorMessage = 'No listing selected.';
        return;
      }

      const listing =
        await this.listingService.getListingById(this.listingId);

      if (!listing) {
        this.errorMessage = 'Listing not found.';
        return;
      }

      if (listing.sellerId !== userId) {
        this.errorMessage =
          'You can only edit your own listings.';
        return;
      }

      this.sellerId = listing.sellerId;

      this.editListingForm.patchValue({

        title: listing.title,
        category: listing.category,
        condition: listing.condition,
        price: listing.price,
        location: listing.location,
        description: listing.description

      });

      this.originalImage = listing.photoUrl;
      this.productImage = listing.photoUrl;

      this.canEdit = true;

    } catch (error) {

      this.errorMessage = 'Unable to load listing details.';

    } finally {

      this.isInitializing = false;
      this.cdr.markForCheck();

    }

  }

  onImageChange(event: Event) {

    if (this.isLoading || this.isInitializing || !this.canEdit) {
      return;
    }

    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please select a valid image.';
      return;
    }

    this.errorMessage = '';

    const reader = new FileReader();

    reader.onload = () => {

      this.productImage = reader.result as string;
      this.selectedFile = file;

      this.cdr.markForCheck();

    };

    reader.readAsDataURL(file);

  }

  async onEditItem() {

    if (this.isLoading || this.isInitializing || !this.canEdit) {
      return;
    }

    if (this.editListingForm.invalid) {

      this.editListingForm.markAllAsTouched();
      return;

    }

    if (this.authService.getCurrentUserId() !== this.sellerId) {

      this.errorMessage = 'You can only edit your own listings.';
      return;

    }

    const values = this.editListingForm.getRawValue();

    const category = values.category as ListingCategory;
    const condition = values.condition as ListingCondition;

    if (
      !values.title?.trim() ||
      !values.description?.trim() ||
      !values.location?.trim()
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
      !Number.isInteger(values.price) ||
      values.price < 1
    ) {
      this.errorMessage = 'Please enter a valid whole number price.';
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    try {

      let photoUrl = this.originalImage;

      if (this.selectedFile) {

        photoUrl = await this.imageUploadService.uploadImage(
          this.selectedFile
        );

      }

      await this.listingService.updateListing(

        this.listingId,

        {
          title: values.title.trim(),
          category: category,
          condition: condition,
          price: values.price,
          location: values.location.trim(),
          description: values.description.trim(),
          photoUrl: photoUrl
        }

      );

      this.originalImage = photoUrl;
      this.productImage = photoUrl;
      this.selectedFile = null;

      await this.router.navigate(['/my-listings']);

    } catch (error) {

      this.errorMessage =
        'Unable to confirm the update. Check My Listings before trying again.';

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}