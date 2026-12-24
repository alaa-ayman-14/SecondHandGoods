import { Component, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  ReactiveFormsModule,
  FormGroup,
  FormControl,
  Validators
} from '@angular/forms';

import { AuthService } from '../core/services/auth.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class Login {

  errorMessage = '';
  isLoading = false;
  showPassword = false;

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  loginForm = new FormGroup({
    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),

    password: new FormControl('', [
      Validators.required
    ]),

    rememberMe: new FormControl(true)
  });

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async onLogin() {

    if (this.isLoading) {
      return;
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    const email = this.loginForm.controls.email.value!;
    const password = this.loginForm.controls.password.value!;
    const rememberMe = this.loginForm.controls.rememberMe.value!;

    try {

      const profile = await this.authService.login(
        email,
        password,
        rememberMe
      );

      if (profile) {
        await this.router.navigate(['/dashboard']);
      } else {
        await this.authService.logout();
        this.errorMessage = 'User profile not found.';
      }

    } catch (error) {

      this.errorMessage = 'Unable to log in. Check your details and try again.';

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}