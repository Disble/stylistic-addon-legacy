// Runs the library inside a real Word and posts what happened to the page's own server (`POST log`).
import 'promise-polyfill/src/polyfill'
import { apply, readParagraphs } from '../src/word'

function log(line: string): void {
  const out = document.getElementById('out')
  if (out) out.innerText += line + '\n'
  const request = new XMLHttpRequest()
  request.open('POST', 'log', true)
  request.send(line)
}
window.onerror = function (message, url, line) {
  log('ONERROR ' + message + ' @' + url + ':' + line)
}
function step(name: string, run: () => Promise<unknown>): () => Promise<void> {
  return function () {
    return run().then(
      function (value) {
        log(name + ' OK ' + (value === undefined ? '' : JSON.stringify(value)))
      },
      function (error: { name?: string; message?: string; debugInfo?: unknown }) {
        log(name + ' FAIL ' + error.name + ': ' + error.message + ' ' + JSON.stringify(error.debugInfo))
      }
    )
  }
}
const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00Z' }
const seed = step('seed', function () {
  return Word.run(function (context) {
    context.document.body.insertParagraph('The quick brown fox jumps over the lazy dog.', 'Start')
    context.document.body.insertParagraph('It was very unique, and very odd & strange.', 'End')
    return context.sync().then(function () {
      const hits = context.document.body.search('brown', { matchCase: true })
      context.load(hits, 'items')
      return context.sync().then(function () {
        ;(hits.items[0] as Word.Range).font.bold = true
        return context.sync()
      })
    })
  })
})
Office.initialize = function () {
  seed()
    .then(step('read', readParagraphs))
    .then(step('replace', function () {
      return apply({ paragraph: 0, text: 'quick brown fox', occurrence: 0 }, { kind: 'replace', text: 'swift <red> wolf', comment: '[style]\nA livelier animal.', tag: 'stylistic:track-change:a1' }, meta)
    }))
    .then(step('delete second very', function () {
      return apply({ paragraph: 1, text: 'very ', occurrence: 1 }, { kind: 'replace', text: '', tag: 'stylistic:track-change:a2' }, meta)
    }))
    .then(step('italic', function () {
      return apply({ paragraph: 1, text: 'unique', occurrence: 0 }, { kind: 'italic', tag: 'stylistic:track-change:a3' }, meta)
    }))
    .then(step('comment only', function () {
      return apply({ paragraph: 1, text: 'strange', occurrence: 0 }, { kind: 'comment', comment: 'Just a note.', tag: 'stylistic:comment-only:a4' }, meta)
    }))
    .then(step('missing target', function () {
      return apply({ paragraph: 1, text: 'absent', occurrence: 0 }, { kind: 'replace', text: 'x', tag: 't' }, meta)
    }))
    .then(step('read again', readParagraphs))
    .then(function () {
      log('DONE')
    })
}
