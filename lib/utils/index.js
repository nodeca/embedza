// Utils
//
'use strict'

function isPlainObject (value) {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

// Recursively merge properties of plain objects into target.
// Replace arrays as a whole.
function merge (target, ...sources) {
  for (const source of sources) {
    if (source == null) continue

    for (const key of Object.keys(source)) {
      if (key === '__proto__') continue

      const value = source[key]
      if (value === undefined) continue

      if (isPlainObject(value)) {
        const current = Object.prototype.hasOwnProperty.call(target, key) && target[key]
        target[key] = merge(isPlainObject(current) ? current : {}, value)
      } else {
        target[key] = Array.isArray(value) ? value.slice() : value
      }
    }
  }
  return target
}

// Get meta value by list of names in priority order
//
function findMeta (meta, names) {
  if (!meta) return null

  if (!Array.isArray(names)) names = [names]

  for (const name of names) {
    const record = meta.find(item => item.name === name)
    if (record) return record.value
  }
}

// Group meta records from namespace by fields
//
// - meta ([Object]) - array of meta records with `name` and `value`
// - namespace (String) - namespace filter by ('og:image', 'twitter:video', ...)
// - groupBy ([String]) - array of possible keys to group ('og:image:src', 'og:image:url')
//
//   console.log(getMeta(meta, 'og:video', [ 'og:video', 'og:video:src', 'og:video:url' ]));
//
//   [
//     [
//       { name: 'og:video:url', value: 'https://www.youtube.com/embed/jNQXAC9IVRw' },
//       { name: 'og:video:secure_url', value: 'https://www.youtube.com/embed/jNQXAC9IVRw' },
//       { name: 'og:video:type', value: 'text/html' },
//       { name: 'og:video:width', value: '480' },
//       { name: 'og:video:height', value: '360' }
//     ],
//     [
//       { name: 'og:video:url', value: 'http://www.youtube.com/v/jNQXAC9IVRw?version=3&autohide=1' },
//       { name: 'og:video:secure_url', value: 'https://www.youtube.com/v/jNQXAC9IVRw?version=3&autohide=1' },
//       { name: 'og:video:type', value: 'application/x-shockwave-flash' },
//       { name: 'og:video:width', value: '480' },
//       { name: 'og:video:height', value: '360' },
//       { name: 'og:video:tag', value: 'jawed' },
//       { name: 'og:video:tag', value: 'karim' },
//       { name: 'og:video:tag', value: 'elephant' },
//       { name: 'og:video:tag', value: 'zoo' },
//       { name: 'og:video:tag', value: 'youtube' },
//       { name: 'og:video:tag', value: 'first' },
//       { name: 'og:video:tag', value: 'video' }
//     ]
//   ]
//
function groupMeta (meta, namespace, groupBy) {
  if (!meta) return []

  const records = meta.filter(o => o.name.toLowerCase().startsWith(namespace))

  const result = []
  let item = []

  records.forEach(record => {
    if (groupBy.indexOf(record.name) !== -1 && item.some(i => i.name === record.name)) {
      result.push(item)
      item = []
    }

    item.push(record)
  })

  result.push(item)

  return result
}

// Check record allowed in whitelist
//
function wlCheck (wl, record, value) {
  if (!wl) return false
  if (!value) value = 'allow'

  const [group, key] = record.split('.')
  const wlItem = record in wl ? wl[record] : wl[group] && wl[group][key]

  if (Array.isArray(wlItem)) return wlItem.indexOf(value) !== -1

  return wlItem === value
}

exports.isPlainObject = isPlainObject
exports.merge = merge
exports.findMeta = findMeta
exports.groupMeta = groupMeta
exports.wlCheck = wlCheck
