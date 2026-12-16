// Experiment for a document with Track Changes ON: let Word track plain edits itself, and see how a comment
// can be added without Word tracking the commented text as replaced.
import 'promise-polyfill/src/polyfill'
import { buildPackage } from '../lib/package'

function log(line: string): void {
  const request = new XMLHttpRequest()
  request.open('POST', 'log', true)
  request.send(line)
}
const COMMENT =
  '<w:comment w:id="0" w:author="Stylistic" w:date="2026-12-16T12:00:00Z" w:initials="S"><w:p><w:r><w:t>note</w:t></w:r></w:p></w:comment>'
const START = '<w:commentRangeStart w:id="0"/>'
const END = '<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>'

function onHit(name: string, text: string, index: number, act: (context: Word.RequestContext, range: Word.Range) => void) {
  return function () {
    return Word.run(function (context) {
      const hits = context.document.body.search(text, { matchCase: true })
      context.load(hits, 'items')
      return context.sync().then(function () {
        act(context, hits.items[index] as Word.Range)
        return context.sync()
      })
    }).then(
      function () {
        log(name + ' OK')
      },
      function (error: Error) {
        log(name + ' FAIL ' + error.message)
      }
    )
  }
}
Office.initialize = function () {
  Word.run(function (context) {
    const ooxml = context.document.body.getOoxml()
    return context.sync().then(function () {
      log('trackRevisions in settings: ' + (ooxml.value.indexOf('<w:trackRevisions') >= 0))
    })
  })
    .then(onHit('replace by insertText, then control', 'quick brown fox', 0, function (_context, range) {
      const inserted = range.insertText('swift wolf', 'Replace')
      const control = inserted.insertContentControl()
      control.tag = 'stylistic:track-change:n1'
      control.appearance = 'Hidden'
    }))
    .then(onHit('delete by insertText empty', 'very ', 1, function (_context, range) {
      range.insertText('', 'Replace')
    }))
    .then(onHit('italic by font', 'unique', 0, function (_context, range) {
      range.font.italic = true
    }))
    .then(onHit('point comment at End', 'strange', 0, function (_context, range) {
      range.insertOoxml(buildPackage(START + END, [COMMENT]), 'End')
    }))
    .then(onHit('comment split Start and End', 'odd', 0, function (_context, range) {
      range.insertOoxml(buildPackage(START, [COMMENT]), 'Start')
      range.insertOoxml(buildPackage(END, [COMMENT]), 'End')
    }))
    .then(function () {
      log('DONE')
    })
}
