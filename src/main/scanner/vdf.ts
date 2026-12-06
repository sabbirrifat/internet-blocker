// Minimal parser for Valve's KeyValues text format (libraryfolders.vdf, appmanifest_*.acf).

export type VdfObject = { [key: string]: string | VdfObject }

export function parseVdf(text: string): VdfObject {
  const root: VdfObject = {}
  const stack: VdfObject[] = [root]
  let pendingKey: string | null = null
  let i = 0
  const n = text.length

  const readString = (): string => {
    // assumes text[i] === '"'
    i++
    let out = ''
    while (i < n) {
      const ch = text[i]
      if (ch === '\\' && i + 1 < n) {
        const next = text[i + 1]
        out += next === 'n' ? '\n' : next === 't' ? '\t' : next
        i += 2
        continue
      }
      if (ch === '"') {
        i++
        break
      }
      out += ch
      i++
    }
    return out
  }

  while (i < n) {
    const ch = text[i]
    if (ch === '"') {
      const value = readString()
      if (pendingKey === null) {
        pendingKey = value
      } else {
        stack[stack.length - 1][pendingKey] = value
        pendingKey = null
      }
    } else if (ch === '{') {
      const child: VdfObject = {}
      if (pendingKey !== null) {
        stack[stack.length - 1][pendingKey] = child
        pendingKey = null
      }
      stack.push(child)
      i++
    } else if (ch === '}') {
      if (stack.length > 1) stack.pop()
      pendingKey = null
      i++
    } else if (ch === '/' && text[i + 1] === '/') {
      while (i < n && text[i] !== '\n') i++
    } else if (/\s/.test(ch)) {
      i++
    } else {
      // unquoted token
      let token = ''
      while (i < n && !/[\s{}"]/.test(text[i])) token += text[i++]
      if (pendingKey === null) pendingKey = token
      else {
        stack[stack.length - 1][pendingKey] = token
        pendingKey = null
      }
    }
  }
  return root
}

/** Case-insensitive child lookup. */
export function vdfGet(obj: VdfObject | undefined, key: string): string | VdfObject | undefined {
  if (!obj) return undefined
  const lower = key.toLowerCase()
  for (const k of Object.keys(obj)) if (k.toLowerCase() === lower) return obj[k]
  return undefined
}

export function vdfString(obj: VdfObject | undefined, key: string): string | undefined {
  const v = vdfGet(obj, key)
  return typeof v === 'string' ? v : undefined
}

export function vdfObject(obj: VdfObject | undefined, key: string): VdfObject | undefined {
  const v = vdfGet(obj, key)
  return typeof v === 'object' ? v : undefined
}
