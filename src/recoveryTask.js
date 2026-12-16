import { processArchive } from './recoveryArchive';

export async function runRecoveryTask(input) {
  if (typeof Worker === 'undefined') return processArchive(input);
  const worker = new Worker(new URL('./recoveryArchive.worker.js', import.meta.url), { type: 'module' });
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Recovery archive processing failed'));
      timer = setTimeout(() => reject(new DOMException('Recovery archive timed out', 'RecoveryTimeoutError')), 60000);
      worker.onerror = worker.onmessageerror = fail;
      worker.onmessage = ({ data }) => data.error ? fail() : resolve(data.result);
      worker.postMessage(input);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
