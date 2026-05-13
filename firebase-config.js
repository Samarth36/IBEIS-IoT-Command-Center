// Firebase Configuration & Initialization
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAAwIKgEk3V7wWfqCzaqzv4bX8T3B7vab4",
    authDomain: "dashboard-7ded7.firebaseapp.com",
    databaseURL: "https://dashboard-7ded7-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "dashboard-7ded7",
    storageBucket: "dashboard-7ded7.firebasestorage.app",
    messagingSenderId: "627637549179",
    appId: "1:627637549179:web:ba107840cc5b8740fdcade",
    measurementId: "G-L4SH5LHP1H"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

export { auth, db };
