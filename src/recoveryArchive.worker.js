import { processArchive } from './recoveryArchive';

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: processArchive(data) });
  } catch {
    self.postMessage({ error: true });
  }
};
