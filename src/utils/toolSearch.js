import { toolSearchTerms } from './tools'

const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function oneEditApart(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false
  let a = 0, b = 0, edits = 0
  while (a < left.length && b < right.length) {
    if (left[a] === right[b]) { a++; b++; continue }
    if (++edits > 1) return false
    if (left.length >= right.length) a++
    if (left.length <= right.length) b++
  }
  return edits + Math.max(left.length - a, right.length - b) <= 1
}

export function matchesTool(tool, query) {
  const terms = normalize(query).split(' ').filter(Boolean)
  if (!terms.length) return true
  const text = normalize(`${tool.name} ${tool.description} ${tool.group} ${toolSearchTerms[tool.path] || ''}`)
  const words = text.split(' ')
  return terms.every(term => text.includes(term) || (term.length >= 4 && words.some(word => oneEditApart(term, word))))
}
