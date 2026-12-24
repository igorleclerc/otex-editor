declare module 'virtual:icons' {
  import type { IconName, IconSet } from './names'

  /** Par série puis par nom : le cadre (`viewBox`) et le dessin. */
  export const drawings: Record<IconSet, Partial<Record<IconName, [viewBox: string, body: string]>>>
  export const credits: { name: string; author: string; license: string; url: string; licenseUrl: string }[]
}
