// Experiment: which way of inserting a tracked deletion makes Word add a space of its own.
import 'promise-polyfill/src/polyfill'
import { replaceTracked } from '../lib/revise'
import { apply, readParagraphs } from '../src/word'

function log(line: string): void {
  const request = new XMLHttpRequest()
  request.open('POST', 'log', true)
  request.send(line)
}
const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00Z' }
function report(name: string) {
  return function () {
    return readParagraphs().then(
      function (texts) {
        log(name + ' -> ' + JSON.stringify(texts[0]))
      },
      function (error: Error) {
        log(name + ' FAIL ' + error.message)
      }
    )
  }
}
function hit(text: string, index: number, act: (context: Word.RequestContext, range: Word.Range) => Promise<unknown>) {
  return function () {
    return Word.run(function (context) {
      const hits = context.document.body.search(text, { matchCase: true })
      context.load(hits, 'items')
      return context.sync().then(function () {
        return act(context, hits.items[index] as Word.Range)
      })
    }).then(undefined, function (error: Error) {
      log('FAIL ' + text + ': ' + error.message)
    })
  }
}
Office.initialize = function () {
  Word.run(function (context) {
    context.document.body.insertParagraph('aa very bb very cc very dd very ee very ff.', 'Start')
    return context.sync()
  })
    .then(report('seed'))
    // A: plain range, no content control, target with a trailing space
    .then(hit('very ', 0, function (context, range) {
      const ooxml = range.getOoxml()
      return context.sync().then(function () {
        range.insertOoxml(replaceTracked(ooxml.value, '', meta), 'Replace')
        return context.sync()
      })
    }))
    .then(report('A plain range, trailing space'))
    // B: the library's way, target with a leading space
    .then(function () {
      return apply({ paragraph: 0, text: ' very', occurrence: 1 }, { kind: 'replace', text: '', tag: 'b' }, meta, false).then(undefined, function (e: Error) { log('B FAIL ' + e.message) })
    })
    .then(report('B control, leading space'))
    // C: the library's way, target without spaces
    .then(function () {
      return apply({ paragraph: 0, text: 'very', occurrence: 2 }, { kind: 'replace', text: '', tag: 'c' }, meta, false).then(undefined, function (e: Error) { log('C FAIL ' + e.message) })
    })
    .then(report('C control, no space'))
    // D: the library's way, trailing space, replaced by a word with a trailing space
    .then(function () {
      return apply({ paragraph: 0, text: 'very ', occurrence: 0 }, { kind: 'replace', text: 'quite ', tag: 'd' }, meta, false).then(undefined, function (e: Error) { log('D FAIL ' + e.message) })
    })
    .then(report('D control, trailing space, replaced'))
    // E: the library's way, trailing space, deleted (the case that showed the extra space)
    .then(function () {
      return apply({ paragraph: 0, text: 'very ', occurrence: 0 }, { kind: 'replace', text: '', tag: 'e' }, meta, false).then(undefined, function (e: Error) { log('E FAIL ' + e.message) })
    })
    .then(report('E control, trailing space'))
    .then(function () {
      log('DONE')
    })
}
