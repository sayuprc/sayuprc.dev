import * as simpleIcons from 'simple-icons'

// Simple Icons (CC0) のロゴの SVG パスを、slug (https://simpleicons.org/ の名前を小文字で詰めたもの) から引く。
// viewBox は 0 0 24 24
export function iconPath(slug: string): string {
  const key = `si${slug[0].toUpperCase()}${slug.slice(1)}` as keyof typeof simpleIcons
  const icon = simpleIcons[key]
  if (!icon) throw new Error(`Simple Icons に ${slug} のアイコンがない`)
  return icon.path
}
