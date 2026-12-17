// Runs the library inside a real Word and posts what happened to the page's own server (`POST log`).
import 'promise-polyfill/src/polyfill'
import { apply, isTrackingOn, readParagraphs, resolveChange } from '../src/word'

/** Runs the manual in-Word check once Office is ready; every step is logged and posted to the page's server. */
export function runE2e(): void {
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
  let tracked = false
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
  // A document that already holds the text (the Track Changes run, where seeding would itself be tracked) is left as is.
  function seedIfEmpty(): Promise<void> {
    return readParagraphs().then(function (texts) {
      if (texts[0] === 'The quick brown fox jumps over the lazy dog.') {
        log('seed skipped')
        return
      }
      return seed()
    })
  }
  Office.initialize = function () {
    seedIfEmpty()
      .then(step('track changes on', function () {
        return isTrackingOn().then(function (on) {
          tracked = on
          return on
        })
      }))
      .then(step('read', readParagraphs))
      .then(step('replace', function () {
        return apply({ paragraph: 0, text: 'quick brown fox', occurrence: 0 }, { kind: 'replace', text: 'swift <red> wolf', comment: '[style]\nA livelier animal.', tag: 'stylistic:track-change:a1' }, meta, tracked)
      }))
      .then(step('delete second very', function () {
        return apply({ paragraph: 1, text: 'very ', occurrence: 1 }, { kind: 'replace', text: '', tag: 'stylistic:track-change:a2' }, meta, tracked)
      }))
      .then(step('italic', function () {
        return apply({ paragraph: 1, text: 'unique', occurrence: 0 }, { kind: 'italic', tag: 'stylistic:track-change:a3' }, meta, tracked)
      }))
      .then(step('comment only', function () {
        return apply({ paragraph: 1, text: 'strange', occurrence: 0 }, { kind: 'comment', comment: 'Just a note.', tag: 'stylistic:comment-only:a4' }, meta, tracked)
      }))
      .then(step('missing target', function () {
        return apply({ paragraph: 1, text: 'absent', occurrence: 0 }, { kind: 'replace', text: 'x', tag: 't' }, meta, tracked)
      }))
      .then(step('read again', readParagraphs))
      .then(step('second paragraph as XML', function () {
        return Word.run(function (context) {
          const all = context.document.body.paragraphs
          context.load(all, 'items')
          return context.sync().then(function () {
            const ooxml = (all.items[1] as Word.Paragraph).getOoxml()
            return context.sync().then(function () {
              const xml = ooxml.value
              return xml.substring(xml.indexOf('<w:body>'), xml.indexOf('<w:sectPr')).replace(/ w:rsid[A-Za-z]*="[^"]*"/g, '')
            })
          })
        })
      }))
      .then(step('accept replace', function () {
        return resolveChange('stylistic:track-change:a1', 'accept')
      }))
      .then(step('reject delete', function () {
        return resolveChange('stylistic:track-change:a2', 'reject')
      }))
      .then(step('reject italic', function () {
        return resolveChange('stylistic:track-change:a3', 'reject')
      }))
      .then(step('read resolved', readParagraphs))
      .then(function () {
        log('DONE')
      })
  }
}

runE2e()
