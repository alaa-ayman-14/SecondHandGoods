import { Injectable } from '@angular/core';
import {
  doc,
  getDoc,
  updateDoc,
  increment
} from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { auth, db } from '../config/firebase.config';
import { UserProfile } from '../models';

@Injectable({
  providedIn: 'root'
})
export class UserService {

  async getUserProfile(uid: string): Promise<UserProfile | null> {
    const userRef = doc(db, 'users', uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
      return null;
    }

    return snapshot.data() as UserProfile;
  }

  async updateUserProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'name' | 'aboutMe' | 'avatarUrl' | 'contactInfo'>>
  ): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, updates);

    if (auth.currentUser && auth.currentUser.uid === uid) {
      await updateProfile(auth.currentUser, {
        displayName: updates.name ?? auth.currentUser.displayName,
        photoURL: updates.avatarUrl ?? auth.currentUser.photoURL
      });
    }
  }

  async adjustUserCount(
    uid: string,
    field: 'listingsCount' | 'itemsSoldCount',
    delta: number
  ): Promise<void> {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      [field]: increment(delta)
    });
  }
}