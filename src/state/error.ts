/** Les commandes Rust échouent avec une phrase, le reste avec une `Error`. */
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))
