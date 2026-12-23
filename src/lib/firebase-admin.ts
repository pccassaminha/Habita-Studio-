import fs from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function resolveProjectId(): string {
  const fromEnv = process.env['FIREBASE_PROJECT_ID'] || process.env['GOOGLE_CLOUD_PROJECT'];
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(
      new URL('../../firebase-applet-config.json', import.meta.url),
      'utf8',
    );
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) return parsed.projectId;
  } catch {
    // Fallback if config JSON is outside traced serverless bundle
  }
  return 'resolute-framing-1l37k';
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: resolveProjectId(),
    });

export const adminAuth = getAuth(adminApp);
