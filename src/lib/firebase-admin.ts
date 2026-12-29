import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      // verifyIdToken() validates JWT signatures against Google's public certs over HTTPS (zero IAM needed).
      projectId: firebaseConfig.projectId,
    });

export const adminAuth = getAuth(adminApp);
