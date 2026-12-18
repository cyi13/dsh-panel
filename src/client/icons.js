import { createElement as h } from 'react'

const symbols = {
  board: 'M4 4h16v6H4zM4 14h6v6H4zM14 14h6v6h-6z',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  next: 'm9 6 6 6-6 6',
  search: 'M20 20l-4-4m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  refresh: 'M20 4v5h-5M4 20v-5h5m11-3a8 8 0 0 0-14-5l-2 2m16 6-2 2a8 8 0 0 1-14-5',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  pin: 'm12 16-5-5m5 5 3-3 4-1 2-2-7-7-2 2-1 4-4 4 5 5m0-2-7 7',
  unpin: 'm3 3 18 18M9 9l-5 2 9 9 2-5M10 5l2-2 9 9-2 2M9 15l-6 6',
  details: 'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  editor: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  link: 'M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  unlink: 'M8 9l-4 4a5 5 0 0 0 7 7l4-4M16 15l4-4a5 5 0 0 0-7-7L9 8M3 3l18 18',
  chat: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z',
  activity: 'M4 20V10m8 10V4m8 16V8',
  external: 'M14 4h6v6m0-6L10 14M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4',
  plus: 'M12 5v14M5 12h14',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
  chevronDown: 'm6 9 6 6 6-6',
  check: 'm4 12 5 5L20 6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.3',
  close: 'M18 6 6 18M6 6l12 12',
  branch: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9',
  play: 'M7 5l12 7-12 7V5Z',
  stop: 'M6 6h12v12H6Z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
}

export function Icon({ name, size = 16 }) {
  return h('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
  }, h('path', { d: symbols[name] }))
}
