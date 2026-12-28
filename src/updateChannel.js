import { Capacitor, registerPlugin } from '@capacitor/core';
import { fetchLatestReleaseVersion } from './appUpdates';

const DistributionChannel = registerPlugin('DistributionChannel');
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.kelani.sbdtracker';

// Local web review only. Production builds and native installation checks never use this preview.
function webPreviewChannel() {
  if (!import.meta.env.DEV || Capacitor.getPlatform() !== 'web' || typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('previewUpdateChannel');
  return ['play', 'direct', 'unknown'].includes(value) ? value : null;
}

export function initialUpdateChannel() {
  if (Capacitor.getPlatform() === 'ios') return 'ios';
  return webPreviewChannel() || (Capacitor.getPlatform() === 'android' ? 'pending' : 'direct');
}

export function canCheckGitHubUpdates(channel) {
  return channel === 'direct';
}

export async function resolveUpdateChannel() {
  if (Capacitor.getPlatform() === 'ios') return 'ios';
  const preview = webPreviewChannel();
  if (preview) return preview;
  if (Capacitor.getPlatform() !== 'android') return 'direct';
  let timeout;
  const result = await Promise.race([
    DistributionChannel.getChannel(),
    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Installation source lookup timed out')), 3000); }),
  ]).finally(() => clearTimeout(timeout));
  if (!['play', 'direct'].includes(result?.channel)) {
    throw new Error('Unrecognized installation source result');
  }
  return result.channel;
}

export async function fetchChannelReleaseVersion(channel, fetchVersion = fetchLatestReleaseVersion) {
  return canCheckGitHubUpdates(channel) ? fetchVersion() : null;
}

export async function requestPlayReview() {
  await DistributionChannel.requestReview();
}

export async function checkPlayUpdate() {
  if (webPreviewChannel() === 'play') {
    return new URLSearchParams(window.location.search).get('previewAvailable') === '1';
  }
  if (Capacitor.getPlatform() !== 'android') throw new Error('Play updates require Android');
  let timeout;
  const result = await Promise.race([
    DistributionChannel.checkPlayUpdate(),
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Google Play check timed out')), 15000);
    }),
  ]).finally(() => clearTimeout(timeout));
  if (typeof result?.available !== 'boolean') throw new Error('Unknown Play update status');
  return result.available;
}
