import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import * as dotenv from 'dotenv';
dotenv.config();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const tracksToCreate = [
  'Abono',
  'BKO Abertura',
  'FATCA',
  'Vintage PJ',
  'SH PME',
  'Premium PJ',
  'WM'
];

async function seedTracks() {
  console.log('Starting to seed tracks...');
  const tracksRef = collection(db, 'tracks');
  
  for (const trackName of tracksToCreate) {
    const q = query(tracksRef, where('name', '==', trackName));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      await addDoc(tracksRef, {
        name: trackName,
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });
      console.log(`Created track: ${trackName}`);
    } else {
      console.log(`Track already exists: ${trackName}`);
    }
  }
  console.log('Finished seeding tracks.');
  process.exit(0);
}

seedTracks().catch(console.error);
