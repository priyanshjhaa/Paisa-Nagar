/** Small screens get the compact layout. style.css uses the same limits. */
export const phone = () => innerWidth < 820 || sideways()
/** A phone on its side: too short to stack panels under the town, so they go beside it. */
export const sideways = () => innerHeight < 520 && innerWidth >= 560
