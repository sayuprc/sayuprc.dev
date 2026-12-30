---
title: 埋め込みのカードを確かめる記事
published_at: 2026-06-01T09:00:00+09:00
tags: [sample, embed]
---

ビルド時に内容を取得してカードにします。

## X のポスト

<XPost url="https://x.com/sayuprc/status/2127768510009151865" />

## ほかのサイトのリンク

<OgCard url="https://astro.build/" />

取得できないサイトはドメインだけのリンクになります。

<OgCard url="https://this-domain-does-not-exist.invalid/" />

## GitHub のリポジトリ

<GitHub repo="sayuprc/sayuprc.dev" />

## GitHub のファイル

<GitHub url="https://github.com/withastro/astro/blob/main/.editorconfig#L1-L5" />

## YouTube の動画

<YouTube url="https://youtu.be/M7lc1UVf-VE" start="5" />
