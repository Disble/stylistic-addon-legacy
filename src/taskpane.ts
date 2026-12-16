// Entry point: builds the ports from word.ts and the hub client, and mounts the app. Hub text is only ever set with
// textContent. The look and behaviour follow the main add-in; odd/parity.md lists what is and is not matched.
import 'promise-polyfill/src/polyfill'
import { createFlow } from './flow'
import { createHub, readToken } from './hub'
import type { Hub } from './hub'
import { createLocalPreferences } from './domain/preferences'
import { ADDIN_VERSION } from './version'
import { mountApp } from './ui/app'
import {
  apply,
  documentId,
  documentTitle,
  hostInfo,
  isTrackingOn,
  listControlTags,
  loadLedger,
  preferenceStorage,
  readDocument,
  readSelection,
  resolveChange,
  reveal,
  saveLedger,
  watchSelection
} from './word'

let hub: Hub | undefined

/** The hub client is built on first use: a pane not opened from the hub has no token and says so then. */
function getHub(): Hub {
  if (!hub) hub = createHub({ baseUrl: location.protocol + '//' + location.host + '/api/v1', token: readToken(document) })
  return hub
}

/** The flow can restore a remembered review without a token: the hub is only reached when a call needs it. */
const lazyHub: Hub = {
  status: function () { return getHub().status() },
  start: function (documentId, body) { return getHub().start(documentId, body) },
  poll: function (id) { return getHub().poll(id) },
  cancel: function (id) { return getHub().cancel(id) },
  feedback: function (id, action, comment) { return getHub().feedback(id, action, comment) },
  preferences: function () { return getHub().preferences() },
  savePreferences: function (text) { return getHub().savePreferences(text) },
  reportApplyFailure: function (body) { return getHub().reportApplyFailure(body) }
}

const prefs = createLocalPreferences(preferenceStorage())

function start(): void {
  const root = document.getElementById('app') as HTMLElement
  mountApp(root, {
    createFlow: function (onState) {
      return createFlow({
        hub: lazyHub,
        readDocument: readDocument,
        readSelection: readSelection,
        ledger: { load: loadLedger, save: saveLedger, tags: listControlTags },
        settings: function () {
          return { insertWordComments: prefs.insertWordComments(), reportApplyFailures: prefs.reportApplyFailures() }
        },
        diagnostics: function () {
          const host = hostInfo()
          return { addinVersion: ADDIN_VERSION, platform: host.platform, version: host.version }
        },
        documentId: documentId,
        documentTitle: documentTitle,
        isTrackingOn: isTrackingOn,
        apply: apply,
        resolveChange: resolveChange,
        reveal: reveal,
        wait: function (ms) {
          return new Promise<void>(function (resolve) {
            setTimeout(resolve, ms)
          })
        },
        now: function () {
          return new Date()
        },
        onState: onState
      })
    },
    hub: getHub,
    prefs: prefs,
    documentTitle: documentTitle,
    watchSelection: watchSelection
  })
}

Office.initialize = function () {
  start()
}
