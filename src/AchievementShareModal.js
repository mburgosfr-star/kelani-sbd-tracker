import SheetHeader from './SheetHeader';
import { beginActivity } from './AppActivity';
import { WorkoutShareButton } from './CompletionVolume';
import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { KELANI_DOWNLOAD_URL, achievementShareText, renderAchievementCard } from './achievementShare';

export async function shareAppLink() {
  const link = { url: KELANI_DOWNLOAD_URL };
  if (Capacitor.isNativePlatform()) await Share.share(link);
  else if (navigator.share && (!navigator.canShare || navigator.canShare(link))) await navigator.share(link);
  else {
    await navigator.clipboard.writeText(link.url);
    return 'copied';
  }
  return 'shared';
}

export function shareCancelled(err) {
  return err?.name === 'AbortError' || /cancel|dismiss/i.test(err?.message || '');
}

const shareFolder = 'kelani-shares';

async function pruneShareCache() {
  try {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const { files } = await Filesystem.readdir({ directory: Directory.Cache, path: shareFolder });
    for (const file of files) {
      if (file.type === 'file' && /^[a-f0-9]{32}[.]png$/.test(file.name) && file.mtime < cutoff) {
        await Filesystem.deleteFile({ directory: Directory.Cache, path: `${shareFolder}/${file.name}` });
      }
    }
  } catch {
    console.warn('Could not clear expired share images');
  }
}

function downloadName(card) {
  return `kelani-${card.kind || 'achievement'}.png`;
}

export function DownloadNotice({ t, name }) {
  return name ? <p role="status" style={{ color: '#ffb56a', textAlign: 'center', margin: '6px 0', fontSize: 14 }}>
    {t.shareDownloadStarted} <strong>{name}</strong>
  </p> : null;
}

export async function shareAchievementImage(card, image, signal) {
  const text = achievementShareText(card);
  if (Capacitor.isNativePlatform()) {
    // A receiving app can read the URI long after the chooser closes.
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
    const result = await Filesystem.writeFile({
      path: `${shareFolder}/${id}.png`, data: image.split(',')[1], directory: Directory.Cache, recursive: true,
    });
    void pruneShareCache();
    if (signal?.aborted) return 'cancelled';
    await Share.share({ title: card.title, text, files: [result.uri], dialogTitle: card.title });
    return 'shared';
  }
  const binary = atob(image.split(',')[1]);
  const file = new File([Uint8Array.from(binary, c => c.charCodeAt(0))], downloadName(card), { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ title: card.title, text, files: [file] });
      return 'shared';
    } catch (error) {
      if (error?.name !== 'NotAllowedError') throw error;
    }
  }
  const link = document.createElement('a');
  link.href = image;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return 'saved';
}

export function useDirectShare() {
  const pending = React.useRef(null);
  const [sharing, setSharing] = React.useState(false);
  const [download, setDownload] = React.useState(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => () => pending.current?.abort(), []);
  const resetShare = React.useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    setSharing(false);
    setDownload(null);
    setFailed(false);
  }, []);
  async function shareDirect(next, render = renderAchievementCard) {
    if (pending.current) return;
    setDownload(null);
    setFailed(false);
    const task = new AbortController();
    pending.current = task;
    setSharing(true);
    try {
      const image = await render(next);
      if (task.signal.aborted) return;
      const status = await shareAchievementImage(next, image, task.signal);
      if (status === 'saved' && !task.signal.aborted) setDownload(downloadName(next));
    } catch (error) {
      if (!task.signal.aborted && !shareCancelled(error)) setFailed(true);
    } finally {
      if (pending.current === task) {
        pending.current = null;
        setSharing(false);
      }
    }
  }
  return { shareDirect, resetShare, sharing, failed, download };
}

export function useResultShare(screen, workout, celebration) {
  const { shareDirect, resetShare, sharing, failed, download } = useDirectShare();
  useEffect(() => { resetShare(); }, [screen, workout, celebration, resetShare]);
  return { shareResult: shareDirect, sharing, failed, download };
}

export default function AchievementShareModal({ card, t, onClose, Modal, buttonStyle, nested = false }) {
  const title = card.kind === 'about' ? t.strengthRecordsTitle
    : card.kind === 'consistency' ? t.streakTitle : card.title || t.sharePreviewTitle;
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  return <Modal onClose={onClose} zIndex={750}>
    <div ref={dialogRef} className="achievement-preview" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      style={{ outline: 'none', textAlign: 'center' }} onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
        if (event.key === 'Tab') {
          const controls = [...dialogRef.current.querySelectorAll('a[href], button:not(:disabled)')];
          const first = controls[0]; const last = controls[controls.length - 1];
          if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
      }}>
    <SharePreview card={card} t={t} buttonStyle={buttonStyle}
      header={{ back: nested, title, closeLabel: nested ? t.back : t.close, onClose }} />
    </div>
  </Modal>;
}

export function SharePreview({ card, t, buttonStyle, header, renderSheet }) {
  const [preview, setPreview] = useState(null);
  const image = preview?.card === card ? preview.image : '';
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setPreview(null);
    const finish = beginActivity('sharePreparing');
    renderAchievementCard(card).then(value => { if (active) setPreview({ card, image: value }); })
      .catch(() => { if (active) setError(t.shareImageError); })
      .finally(finish);
    return () => { active = false; finish(); };
  }, [card, t]);
  async function share() {
    setError(''); setNotice(''); setBusy(true);
    try {
      const result = await shareAchievementImage(card, image);
      if (result === 'saved') setNotice(t.shareImageSaved);
    } catch (err) {
      if (!shareCancelled(err)) setError(t.shareError);
    } finally { setBusy(false); }
  }
  const action = <WorkoutShareButton disabled={!image || busy} onClick={share} label={t.shareAction} />;
  const content = <>
    {image && <img className="share-card-preview" src={image}
      alt={card.kind === 'medal' ? card.rows[0].value + ' · ' + card.rows[0].label : t.sharePreviewAlt} />}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {notice && <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center' }}><button type="button" style={buttonStyle('secondary', '0')} onClick={async () => {
      try { await navigator.clipboard.writeText(achievementShareText(card)); setNotice(t.shareLinkCopied); }
      catch { setError(t.shareCopyError); }
    }}>{t.shareCopyLink}</button></div>}
  </>;
  if (renderSheet) return renderSheet(action, content);
  return <>{header && <SheetHeader {...header} action={action} />}{content}</>;
}
