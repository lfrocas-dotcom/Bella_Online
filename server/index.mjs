import './env.mjs';
import { FieldValue } from 'firebase-admin/firestore';
import { auth, db, local } from './firebase-admin.mjs';
import { createAnalysisService } from './analysis-service.mjs';
import { createApp } from './app.mjs';
import { createClaimSubmissionService } from './claims-service.mjs';
import { createClaimFollowupService } from './claim-followup.mjs';

const timestamp = () => FieldValue.serverTimestamp();
const analyzeClaim = createAnalysisService({ db, timestamp });

const app = createApp({
  verifyToken: token => auth.verifyIdToken(token, true),
  getActor: async uid => (await db.doc(`users/${uid}`).get()).data(),
  analyzeClaim,
  submitClaim: createClaimSubmissionService({ db, timestamp, analyzeClaim }),
  followup: createClaimFollowupService({ db, timestamp }),
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000').split(',').map(s => s.trim()),
});
const server = app.listen(Number(process.env.PORT || 3001), local ? '127.0.0.1' : '0.0.0.0', () => {
  console.log(`API Bella Online lista en puerto ${process.env.PORT || 3001} (${local ? 'emuladores locales' : 'Firebase configurado'}).`);
});
server.requestTimeout = 180_000;

