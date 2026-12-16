// Experiment: tell whether Track Changes is on by inserting one character, looking at how Word wrote it, and
// taking it out again. The settings part of the body package does not say (seen in Word 16.0.9126).
import 'promise-polyfill/src/polyfill'

function log(line: string): void {
  const request = new XMLHttpRequest()
  request.open('POST', 'log', true)
  request.send(line)
}
function probe(): Promise<boolean> {
  return Word.run(function (context) {
    const mark = context.document.body.insertText('​', 'End')
    const ooxml = mark.getOoxml()
    return context.sync().then(function () {
      const tracked = ooxml.value.indexOf('<w:ins ') >= 0
      mark.insertText('', 'Replace')
      return context.sync().then(function () {
        return tracked
      })
    })
  })
}
Office.initialize = function () {
  probe()
    .then(function (tracked) {
      log('first probe: tracked=' + tracked)
      return probe()
    })
    .then(
      function (tracked) {
        log('second probe: tracked=' + tracked)
        log('DONE')
      },
      function (error: Error) {
        log('FAIL ' + error.message)
        log('DONE')
      }
    )
}
