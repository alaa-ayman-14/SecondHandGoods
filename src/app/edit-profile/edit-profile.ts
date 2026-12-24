import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators
} from '@angular/forms';

import { auth } from '../core/config/firebase.config';
import { AuthService } from '../core/services/auth.service';
import { UserService } from '../core/services/user.service';
import { ImageUploadService } from '../core/services/image-upload.service';
import { AccountLayout } from '../shared/account-layout/account-layout';

@Component({
  selector: 'app-edit-profile',
  imports: [ReactiveFormsModule, AccountLayout, RouterLink],
  templateUrl: './edit-profile.html',
  styleUrl: './edit-profile.scss',
})
export class EditProfile implements OnInit {

  profileImage = '/images/profile.png';
  selectedFile: File | null = null;

  errorMessage = '';
  successMessage = '';
  isLoading = false;
  isInitializing = true;

  userId: string | null = null;

  constructor(
    private authService: AuthService,
    private userService: UserService,
    private imageUploadService: ImageUploadService,
    private cdr: ChangeDetectorRef
  ) {}

  editProfileForm = new FormGroup({

    name: new FormControl('', [
      Validators.required
    ]),

    about: new FormControl(''),

    password: new FormControl('', [
      Validators.minLength(8),
      Validators.pattern(/^(?=.*\d)(?=.*[^a-zA-Z0-9\s]).*$/)
    ])

  });

  async ngOnInit() {

    try {

      await auth.authStateReady();

      this.userId = this.authService.getCurrentUserId();

      if (!this.userId) {
        this.errorMessage = 'Please log in first.';
        return;
      }

      const profile = await this.userService.getUserProfile(this.userId);

      if (profile) {

        this.editProfileForm.patchValue({
          name: profile.name,
          about: profile.aboutMe
        });

        this.profileImage =
          profile.avatarUrl || '/images/profile.png';

      } else {

        this.errorMessage = 'User profile not found.';
        this.userId = null;

      }

    } catch (error) {

      this.errorMessage = 'Unable to load profile.';
      this.userId = null;

    } finally {

      this.isInitializing = false;
      this.cdr.markForCheck();

    }

  }

  onImageChange(event: Event) {

    const input = event.target as HTMLInputElement;

    if (input.files && input.files[0]) {

      const file = input.files[0];

      if (file.type.startsWith('image/')) {

        this.selectedFile = file;

        const reader = new FileReader();

        reader.onload = () => {
          this.profileImage = reader.result as string;
          this.cdr.markForCheck();
        };

        reader.readAsDataURL(file);

      }

      input.value = '';

    }

  }

  async onEdit() {

    if (this.isLoading || this.isInitializing) {
      return;
    }

    if (this.editProfileForm.invalid) {
      this.editProfileForm.markAllAsTouched();
      return;
    }

    if (!this.userId ||
        this.authService.getCurrentUserId() !== this.userId) {
      this.errorMessage = 'Please log in first.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    let profileSaved = false;

    try {

      const name = this.editProfileForm.controls.name.value!;
      const aboutMe = this.editProfileForm.controls.about.value || '';
      const password = this.editProfileForm.controls.password.value;

      let avatarUrl = this.profileImage;

      if (this.selectedFile) {

        avatarUrl = await this.imageUploadService.uploadImage(
          this.selectedFile
        );

      }

      await this.userService.updateUserProfile(this.userId, {
        name,
        aboutMe,
        avatarUrl
      });

      profileSaved = true;
      this.profileImage = avatarUrl;
      this.selectedFile = null;

      const updatedProfile = await this.userService.getUserProfile(
        this.userId
      );

      this.authService.currentUserProfile.set(updatedProfile);

      if (password) {

        await this.authService.changePassword(password);

      }

      this.editProfileForm.controls.password.reset('');

      this.successMessage = 'Profile updated successfully.';

    } catch (error: any) {

      if (error.code === 'auth/requires-recent-login') {

        this.errorMessage =
          'Profile saved. Please log in again to change your password.';

      } else if (profileSaved) {

        this.errorMessage =
          'Profile saved, but another update could not be completed.';

      } else {

        this.errorMessage =
          'Unable to update profile. Please try again.';

      }

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}