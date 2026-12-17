import rangeBold from './range-bold.body.xml?raw'
import controlTracked from './control-tracked.body.xml?raw'
import body from './body.body.xml?raw'

/** Wraps a recorded body in the package parts Word returns around it. */
export function wrapBody(bodyXml: string): string {
  return (
    '<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage">' +
    '<pkg:part pkg:name="/word/styles.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml">' +
    '<pkg:xmlData><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/></pkg:xmlData></pkg:part>' +
    '<pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml">' +
    '<pkg:xmlData><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
    ' xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"' +
    ' xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml">' +
    bodyXml +
    '</w:document></pkg:xmlData></pkg:part></pkg:package>'
  )
}

/** One of the recorded body packages, wrapped as Word returns it. */
export function fixture(name: 'range-bold' | 'control-tracked' | 'body'): string {
  const bodies = { 'range-bold': rangeBold, 'control-tracked': controlTracked, body: body }
  return wrapBody(bodies[name])
}
