import { cardPinsKey, legacyCardPinsKey, preferredEditorKey } from './constants.js'

export function createCardPins() {
  let snapshot
  try {
    const raw = window.localStorage.getItem(cardPinsKey) ?? window.localStorage.getItem(legacyCardPinsKey)
    const keys = raw === null ? [] : JSON.parse(raw)
    if (!Array.isArray(keys) || keys.some(key => typeof key !== 'string')) throw new Error('Invalid card pins')
    snapshot = { keys: [...new Set(keys)], readable: true }
  } catch {
    snapshot = { keys: [], readable: false }
  }
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(key, pinned) {
      const rest = snapshot.keys.filter(id => id !== key)
      const keys = pinned ? [key, ...rest] : rest
      window.localStorage.setItem(cardPinsKey, JSON.stringify(keys))
      snapshot = { keys, readable: true }
      for (const listener of listeners) listener()
    },
  }
}

export function createEditorPreference() {
  let snapshot = { available: [], selected: null, ready: false, saveError: false }
  const listeners = new Set()
  const notify = () => { for (const listener of listeners) listener() }
  const readSaved = () => {
    try { return window.localStorage.getItem(preferredEditorKey) }
    catch { return null }
  }
  const detectActiveFollowEditor = ids => {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (!key || window.localStorage.getItem(key) !== '1') continue
        for (const id of ids) {
          if (key.startsWith(`dsh-panel.${id}-follow:`) || key.startsWith(`dsh.devdesk-workspace-cards.${id}-follow:`)) return id
        }
      }
    } catch { /* 忽略无法读取存储的情况 */ }
    return null
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setAvailable(items) {
      const unique = []
      const seen = new Set()
      for (const item of items) {
        if (!item || seen.has(item.id)) continue
        seen.add(item.id)
        unique.push({
          id: item.id,
          name: item.name || item.id,
          canFollow: item.canFollow === true,
          openViaNative: item.openViaNative === true,
        })
      }
      const ids = unique.map(item => item.id)
      const saved = readSaved()
      const selected = (saved && seen.has(saved)) ? saved
        : (snapshot.selected && seen.has(snapshot.selected)) ? snapshot.selected
          : detectActiveFollowEditor(ids) ?? ids[0] ?? null
      snapshot = { available: unique, selected, ready: true, saveError: false }
      notify()
    },
    select(id) {
      if (!snapshot.available.some(item => item.id === id) || snapshot.selected === id) return
      let saveError = false
      try { window.localStorage.setItem(preferredEditorKey, id) }
      catch { saveError = true }
      snapshot = { ...snapshot, selected: id, saveError }
      notify()
    },
    reset() {
      snapshot = { available: [], selected: null, ready: false, saveError: false }
      notify()
    },
  }
}
