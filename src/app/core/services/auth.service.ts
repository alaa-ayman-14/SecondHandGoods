import { Injectable, inject, signal } from '@angular/core';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  updatePassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  User
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { auth, db } from '../config/firebase.config';
import { UserProfile } from '../models';
import { UserService } from './user.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private userService = inject(UserService);

  currentFirebaseUser = signal<User | null>(null);
  currentUserProfile = signal<UserProfile | null>(null);

  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor() {
    onAuthStateChanged(auth, async (firebaseUser) => {
      this.currentFirebaseUser.set(firebaseUser);

      if (firebaseUser) {
        const profile = await this.userService.getUserProfile(firebaseUser.uid);
        this.currentUserProfile.set(profile);
        this.currentUserSubject.next(profile);
      } else {
        this.currentUserProfile.set(null);
        this.currentUserSubject.next(null);
      }
    });
  }

  async register(name: string, email: string, password: string): Promise<UserProfile> {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const uid = credential.user.uid;

    const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1E4D3B&color=fff`;

    await updateProfile(credential.user, {
      displayName: name,
      photoURL: defaultAvatar
    });

    const newProfile: UserProfile = {
      uid,
      name,
      email,
      avatarUrl: defaultAvatar,
      aboutMe: '',
      contactInfo: '',
      joinedAt: serverTimestamp() as any,
      ratingAvg: 0,
      reviewsCount: 0,
      itemsSoldCount: 0,
      listingsCount: 0
    };

    await setDoc(doc(db, 'users', uid), newProfile);
    this.currentUserProfile.set(newProfile);
    this.currentUserSubject.next(newProfile);

    return newProfile;
  }

  async login(email: string, password: string, rememberMe: boolean = true): Promise<UserProfile | null> {
    const persistence = rememberMe ? browserLocalPersistence : browserSessionPersistence;
    await setPersistence(auth, persistence);

    const credential = await signInWithEmailAndPassword(auth, email, password);
    const profile = await this.userService.getUserProfile(credential.user.uid);

    this.currentUserProfile.set(profile);
    this.currentUserSubject.next(profile);

    return profile;
  }

  async changePassword(newPassword: string): Promise<void> {
    if (!auth.currentUser) {
      throw new Error('No user is currently logged in.');
    }
    await updatePassword(auth.currentUser, newPassword);
  }

  async logout(): Promise<void> {
    await signOut(auth);
  }

  getCurrentUserId(): string | null {
    return auth.currentUser?.uid ?? null;
  }
}