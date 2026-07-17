const { getDevops, getSecops, getFinops, getIam, getState } = require('./state');

const RESOURCE_MAP = {
  'devops://kubernetes/live-clusters.json':    getDevops,
  'secops://network/threat-intel.json':        getSecops,
  'finops://erp/department-ledgers.json':      getFinops,
  'iam://directory/active-session.json':       getIam,
  'weather://live-risk.json':                  () => getState().weather,
};

function readResource(uri) {
  const getter = RESOURCE_MAP[uri];
  if (!getter) {
    return { error: `Unknown resource URI: ${uri}` };
  }
  return getter();
}

function listResources() {
  return Object.keys(RESOURCE_MAP).map(uri => ({ uri }));
}

module.exports = { readResource, listResources };

// --- Nitrostack SDK registration (show separately, verify before wiring) ---
//
// const { defineResource } = require('nitrostack');   // adjust import to actual SDK export
//
// Object.keys(RESOURCE_MAP).forEach(uri => {
//   defineResource({ uri }, () => ({ content: readResource(uri) }));
// });
