import { initializeApp }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getFirestore }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { getStorage }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { getAuth }
from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


const firebaseConfig = {

    apiKey: "AIzaSyD-lVfBVS-mOmZ7jNcd1Y9GVkThF1o5-7A",

    authDomain: "tripapp-60869.firebaseapp.com",

    projectId: "tripapp-60869",

    storageBucket: "tripapp-60869.firebasestorage.app",

    messagingSenderId: "1027725771492",

    appId: "1:1027725771492:web:482708cc9180c58fe8a2f1"

};


const app =
initializeApp(firebaseConfig);


export const firestore =
getFirestore(app);


export const storage =
getStorage(app);


export const auth =
getAuth(app);


console.log(
    "Firebase initialized with Auth"
);