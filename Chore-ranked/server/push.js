import * as webpush from 'web-push';
import { db, getSetting, setSetting } from './db.js';

let publicKey = getSetting('vapid_public');
let privateKey = getSetting('vapid_private');
if (!publicKey || !privateKey) {
  const keys = webpush.generateVAPIDKeys();
  publicKey = keys.publicKey;
  privateKey = keys.privateKey;
  setSetting('vapid_public', publicKey);
  setSetting('vapid_private', privateKey);
}

webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:chore-ranked@example.com', publicKey, privateKey);

export const vapidPublicKey = publicKey;

export function saveSubscription(userId, sub) {
  db.prepare(
    `INSERT INTO push_subscriptions (endpoint, user_id, keys) VALUES (?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, keys = excluded.keys`
  ).run(sub.endpoint, userId, JSON.stringify(sub.keys));
}

export function removeSubscription(endpoint) {
  db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
}

/** Stuurt een melding naar alle apparaten van een gebruiker. Geeft het aantal geslaagde verzendingen terug. */
export async function notifyUser(userId, payload) {
  const subs = db.prepare('SELECT endpoint, keys FROM push_subscriptions WHERE user_id = ?').all(userId);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: JSON.parse(s.keys) }, JSON.stringify(payload), {
          TTL: 60 * 60 * 4,
        });
        sent++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) removeSubscription(s.endpoint);
        else console.warn('[push] verzenden mislukt:', err.statusCode || err.message);
      }
    })
  );
  return sent;
}
