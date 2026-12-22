/**
 * The seven stops of PRISM, in the order they appear on the page.
 *
 * The ids live here once and are used in three places: on each `<section>` so it
 * can be found, by the section menu's dots, and by the opening hint's skip link.
 * Keeping them in one list is what stops those three from drifting apart.
 *
 * These are plain element ids, not hash links: the address bar is left alone for
 * the playground's share link.
 */
export const SECTION_ID = {
  opening: 'opening',
  chaos: 'chaos',
  infinity: 'infinity',
  duality: 'duality',
  becoming: 'becoming',
  emergence: 'emergence',
  playground: 'playground',
} as const

/** One stop on the page: the element's id, and the short name the menu shows for it. */
export type SectionEntry = {
  id: string
  label: string
}

/** Every section, in page order. The menu draws one dot per entry, in this order. */
export const SECTIONS: SectionEntry[] = [
  { id: SECTION_ID.opening, label: 'Look closer' },
  { id: SECTION_ID.chaos, label: 'Chaos' },
  { id: SECTION_ID.infinity, label: 'Infinity' },
  { id: SECTION_ID.duality, label: 'Duality' },
  { id: SECTION_ID.becoming, label: 'Becoming' },
  { id: SECTION_ID.emergence, label: 'Emergence' },
  { id: SECTION_ID.playground, label: 'Make your own' },
]

/** The playground's id, for the opening hint's skip link. */
export const PLAYGROUND_ID = SECTION_ID.playground

/** The last stop, used by the menu to step aside on a phone when the playground is up. */
export const LAST_SECTION_INDEX = SECTIONS.length - 1
