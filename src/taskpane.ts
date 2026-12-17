// Entry point. Hub text is only ever set with textContent. The look and behaviour follow the main add-in;
// odd/parity.md lists what is and is not matched.
import 'promise-polyfill/src/polyfill'
import { startPane } from './pane'

Office.initialize = function () {
  startPane()
}
