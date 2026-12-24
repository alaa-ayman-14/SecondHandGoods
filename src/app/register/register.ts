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
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {

  errorMessage = '';
  isLoading = false;

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  registerForm = new FormGroup({
    name: new FormControl('', [
      Validators.required
    ]),

    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),

    password: new FormControl('', [
      Validators.required,
      Validators.minLength(8),
      Validators.pattern(/^(?=.*\d)(?=.*[^a-zA-Z0-9\s]).*$/)
    ])
  });

  async onRegister() {

    if (this.isLoading) {
      return;
    }

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.errorMessage = '';
    this.isLoading = true;

    const name = this.registerForm.controls.name.value!;
    const email = this.registerForm.controls.email.value!;
    const password = this.registerForm.controls.password.value!;

    try {

      await this.authService.register(name, email, password);

      await this.router.navigate(['/dashboard']);

    } catch (error: any) {

      if (error.code === 'auth/email-already-in-use') {
        this.errorMessage = 'This email is already registered.';
      } else {
        this.errorMessage = 'Unable to create account. Please try again.';
      }

    } finally {

      this.isLoading = false;
      this.cdr.markForCheck();

    }

  }

}