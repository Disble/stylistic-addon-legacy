/** One part of a flat OPC package. */
export function part(name: string, contentType: string, xml: string): string {
  return '<pkg:part pkg:name="' + name + '" pkg:contentType="' + contentType + '"><pkg:xmlData>' + xml + '</pkg:xmlData></pkg:part>'
}