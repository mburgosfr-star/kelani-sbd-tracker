import { projectSmartPlanningHorizon } from './smartTrainingEngine';

self.onmessage = ({ data }) => {
  self.postMessage(projectSmartPlanningHorizon(data, 28));
};
