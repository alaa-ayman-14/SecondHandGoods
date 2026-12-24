// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBG2ktnzIx10ph-Ec4VDDz6Hj2lvj_LPFA",
  authDomain: "revora-platform.firebaseapp.com",
  projectId: "revora-platform",
  storageBucket: "revora-platform.firebasestorage.app",
  messagingSenderId: "913356112785",
  appId: "1:913356112785:web:faa340746497fd1a061030",
  measurementId: "G-9XC9Z9DDJY"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);