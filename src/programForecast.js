import { projectSmartPlanningHorizon } from './smartTrainingEngine';

// Share a calculation between Program and Calendar. Creating the request on
// Dashboard or Workout does not start the simulation or copy the history.
export function createProgramForecast(getOptions) {
  let pending;
  let cancel;
  return {
    read() {
      if (pending) return pending;
      pending = new Promise((resolve, reject) => {
        const options = getOptions();
        if (!options) return resolve([]);
        if (typeof Worker === 'undefined') return resolve(projectSmartPlanningHorizon(options, 28));

        const worker = new Worker(new URL('./programForecast.worker.js', import.meta.url), { type: 'module' });
        const finish = () => { worker.terminate(); cancel = undefined; };
        cancel = () => {
          finish();
          reject(new DOMException('Forecast superseded', 'AbortError'));
        };
        worker.onmessage = ({ data }) => { finish(); resolve(data); };
        worker.onerror = event => { finish(); reject(new Error(event.message || 'Program forecast failed')); };
        worker.onmessageerror = () => { finish(); reject(new Error('Invalid program forecast response')); };
        try {
          worker.postMessage(options);
        } catch (error) {
          finish();
          reject(error);
        }
      });
      return pending;
    },
    dispose() {
      cancel?.();
      pending = undefined;
    },
  };
}
