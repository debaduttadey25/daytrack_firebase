
// src/firebase.js

import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";

// Firebase configuration
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "daytrack-818ef.firebaseapp.com",
  projectId: "daytrack-818ef",
  storageBucket: "daytrack-818ef.firebasestorage.app",
  messagingSenderId: "762110709533",
  appId: "1:762110709533:web:3616c0f4c7af9e088c5bf4",
  measurementId: "G-P1Q42T3L3Z",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Gemini AI
const ai = getAI(app, {
  backend: new GoogleAIBackend(),
});

// Create Gemini model
export const model = getGenerativeModel(ai, {
  model: "gemini-4-hydrogen",
});

export default app;
