# sayuprc.dev

sayuprc の個人サイトのエンジン。記事とプロジェクトを受け取り、Astro で静的なサイトとして `dist/` に出力する。

次の値を環境変数で渡す。

| 環境変数       | 説明                                                                           |
| -------------- | ------------------------------------------------------------------------------ |
| `SITE_URL`     | サイトの URL。Astro の `site` に渡す                                           |
| `CONTENT_DIR`  | 記事 (Markdown) の配置場所                                                     |
| `PROJECTS_DIR` | プロジェクト (Markdown) の配置場所。なければトップページに projects を出さない |
| `PREVIEW`      | `1` にすると、下書きと予約公開の記事も出力する                                 |

## 記事の置き方

記事は直下に `.md` を 1 つだけ置いたディレクトリにする。URL は `/blog/` の後に `CONTENT_DIR` からのディレクトリのパスを続けたものになる。

```text
CONTENT_DIR/
├── hello/
│   └── article.md      # /blog/hello/。.md の名前は自由
└── 2026/               # .md がないディレクトリは整理用
    └── trip/
        ├── article.md  # /blog/2026/trip/
        └── photo.png   # /blog/2026/trip/photo.png。記事からは ![](./photo.png) で参照する
```

- `CONTENT_DIR` の直下に置いた `.md` は記事にしない
- 次の場合はビルドを止める
  - 記事のディレクトリの中に、別の `.md` がある
  - 整理用のディレクトリに、ファイルが直接置いてある
  - パスが `page/` か `tags/` で始まる (一覧のページ送りやタグ別の一覧と URL がぶつかる)

### 絵文字

本文に `:bowing_man:` のような GitHub の絵文字のショートコードを書くと、絵文字になる。コードの中とタイトルは変換しない。

### 画像の表示幅

画像は本文の幅に収まるように縮めて表示する。表示幅を指定するときは、画像の直後に `{width=<px>}` を書く。本文より広い幅を指定しても、本文の幅に収まる。

```md
![猫](./cat.jpg){width=400}
```

### X のポストの埋め込み

[Ox Content](https://github.com/ubugeeei-prod/ox-content) の書き方で、1 行にポストの URL を書く。ビルド時にポストの本文、投稿者、画像、いいね数などを取得して、カードにする。

```md
<XPost url="https://x.com/<user>/status/<id>" />
```

- 前後は空行で区切る
- 取得できないとき (削除、非公開など) は、リンクだけのカードになる
- 取得結果は `.cache/ox-content/twitter/`、アイコンと画像は `public/ox-content/twitter/` に保存する

### YouTube の動画の埋め込み

1 行に動画の URL を書く。`start` を付けると、その秒数から再生する。

```md
<YouTube url="https://youtu.be/<id>" start="30" />
```

- 前後は空行で区切る
- プレーヤーは、プライバシー強化モードの `youtube-nocookie.com` から読み込む

### リンクのカード

ほかのサイトや GitHub のリンクも同じように 1 行で書くとカードになる。ビルド時に内容を取得する。

```md
<OgCard url="https://example.com/" />
<GitHub repo="<owner>/<name>" />
<GitHub url="https://github.com/<owner>/<name>/blob/<ref>/<path>" />
```

- `OgCard` は、そのサイトの OGP のタイトル、説明、画像を出す。画像はそのサイトから読み込む。取得できないときは、ドメインだけのリンクになる
- `GitHub repo=` は、リポジトリの説明、言語、スターとフォークの数を出す
- `GitHub url=` は、ファイルの中身をコードとして出す。`#L10-L20` を付けると、その行だけを出す

記事に書いた HTML は出力しない。出力するのは、`XPost`、`OgCard`、`GitHub` のカードと、`YouTube` のプレーヤーだけ。

## プロジェクトの置き方

プロジェクトは `PROJECTS_DIR` の直下に 1 つずつ `.md` を置く。それぞれの `.md` がトップページのカードと、プロジェクトのページ (`/projects/<ファイル名>/`) になる。

```md
---
title: arch-scaffy
kind: oss # カードの左上に出す種類
description: PHP の雛形を生成する CLI。 # カードに出す短い説明
tech: [PHP] # 省略できる
url: https://github.com/... # リポジトリやサイト。省略できる
order: 1 # 小さいほど前に並ぶ
---

プロジェクトのページに出す本文。コードブロックや埋め込みのカードは、記事と同じように書ける。
```

- `.md` 以外のファイルやディレクトリを置くと、ビルドを止める。画像は置けない

## 手元で動かす

```sh
mise install
pnpm install
lefthook install   # コミット前に format / lint / style を確かめる
cp .env.example .env   # SITE_URL、CONTENT_DIR、PROJECTS_DIR を書く
pnpm dev
```

`.env` で `PREVIEW=1` にすると、下書きと予約公開の記事も表示する。

## lint と format

```sh
pnpm format   # Prettier で整形する
pnpm lint     # ESLint (自動で直せるものは直す)
pnpm style    # Stylelint (自動で直せるものは直す)
```

CI では `format:check`、`lint:check`、`style:check`、`check`、`build` を実行する。このとき、`CONTENT_DIR` には `sample/posts/`、`PROJECTS_DIR` には `sample/projects/` を使う。

`sample/posts/` には Markdown の書き方、コードブロック、画像の幅、埋め込みのカード、長いタイトル、年のディレクトリでの整理、ページ送りを確かめる記事を置いている。下書き (`draft/`) と予約公開 (`scheduled/`) の記事は、`PREVIEW=1` のときだけ表示される。埋め込みの記事はビルド時に X や GitHub から内容を取得する。
