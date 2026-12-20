import {checkForUpdate} from '../core/update-check.mjs';

// Run only on request. The editor terminates this worker on close or timeout.
self.onmessage = async ({data}) => {
  const report = source => self.postMessage({status:'checking', source});
  self.postMessage(await checkForUpdate(data, fetch, report));
};
