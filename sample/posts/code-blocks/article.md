---
title: コードブロックの見た目を確かめる記事
published_at: 2026-04-01T09:00:00+09:00
tags: [sample, code]
---

ファイル名付き、ファイル名なし、言語なし、長い行のコードブロックを並べます。

## ファイル名付き

```ts title="src/greet.ts"
export function greet(name: string): string {
  return `hello, ${name}`
}
```

## ファイル名なし

```sh
pnpm install
pnpm build
```

```json
{ "name": "sample", "private": true }
```

```diff
-const name = 'old'
+const name = 'new'
```

## 言語なし

```
plain text
```

## 長い行

横にスクロールするかを確かめます。

<!-- prettier-ignore -->
```ts
const veryLongLine = 'この行はとても長いので、本文の幅を超えたときにコードブロックの中で横にスクロールできるかを確かめるために使います'
```
