import type {Pose} from '../gestures'
type Icon = Pose|'crest'|'sound'|'mute'|'book'
const paths:Record<Icon,string> = {
  crest:'M16 1l3.5 9L29 6l-6 10 6 9-10-3-3 9-3-9-10 3 6-9L3 6l9.5 4z M16 8l4 8-4 8-4-8z',
  index:'M17 2c2 6-2 8 1 12 2-1 3-3 3-5 6 5 9 13 3 18-5 5-16 4-19-3-3-7 4-11 7-16-1 5 0 7 2 8 2-4 3-7 3-14z M16 18c0 4-5 6-3 9 2 3 6 2 7-1 1-3-2-5-4-8z',
  middle:'M16 2C13 8 5 16 5 21a11 10 0 0022 0C27 15 20 8 16 2z M9 21c3-5 8 4 15-2 M12 25q4 3 8 0',
  ring:'M19 2L5 18h9l-3 13 16-20h-9z',
  little:'M27 4C14 3 4 8 6 20c2 8 12 8 17-1 2-4 3-10 4-15z M4 29L22 10 M11 21l-1-7 M15 17l6 1',
  palm:'M16 2c4 4 8 5 12 5v9c0 7-7 12-12 15C10 27 4 23 4 16V7c5 0 9-2 12-5z M16 9l5 7-5 7-5-7z',
  fist:'M16 2l9 12-9 16-9-16z M7 14h18 M16 2v28 M2 13l2-3 M28 23l2-3',
  sound:'M3 12h6l7-6v20l-7-6H3z M21 10q7 6 0 12 M25 6q11 10 0 20',
  mute:'M3 12h6l7-6v20l-7-6H3z M22 12l7 8 M29 12l-7 8',
  book:'M2 6q7-2 14 2 7-4 14-2v20q-7-2-14 2-7-4-14-2z M16 8v20'
}
export function Sigil({id}:{id:Icon}) {
  return <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[id]}/></svg>
}

