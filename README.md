# 結城さくな スロット 〜さくふぁみラッシュ〜（Windows PWAパッケージ）

結城さくなの非公式ファン作品です。公式とは関係ありません。無料で遊べるシミュレーションで、換金・景品交換はありません。公式の画像・音声・楽曲ファイルは使用していません（図柄等は描き起こし、音はオリジナル生成）。

AT・特化ゾーン・プレミア演出のMVは、YouTubeの公式埋め込みプレイヤーで表示します。MVの再生にはオンライン接続が必要です（オフライン時はMVなしで遊べます）。動画のダウンロードや音声のみの抽出は行っていません。

## Windowsにインストールする

このパッケージをHTTPSで配信できる場所（GitHub Pages等）に置いてから、そのURLをWindowsのブラウザで開いてインストールします。`index.html` をファイルとして直接開くだけではPWAインストールはできません（Service WorkerはHTTPSまたはlocalhostでのみ動きます）。

### Microsoft Edge
1. 公開URLをEdgeで開く
2. 右上の「…」→「アプリ」→「このサイトをアプリとしてインストール」
3. 名前を確認して「インストール」

### Google Chrome
1. 公開URLをChromeで開く
2. アドレスバー右のインストールアイコン、または「…」→「キャスト、保存、共有」→「ページをアプリとしてインストール」

インストール後はデスクトップ／スタートメニューのアイコンから専用ウィンドウで起動します。ゲーム本体はオフラインでも遊べますが、MV演出だけはオンライン接続が必要です。

## GitHub Pagesへアップロードする

1. GitHubでリポジトリを作成する（例：`sakuna-sumasuro`）
2. このフォルダの中身（`index.html`、`manifest.webmanifest`、`sw.js`、`icon-192.png`、`icon-512.png`、`ogp.png`、`README.md`）をリポジトリのルートにアップロードする
3. リポジトリの Settings → Pages → Branch を `main` / `(root)` にして保存する
4. 数分後、`https://<ユーザー名>.github.io/<リポジトリ名>/` で開けるようになる

## 更新するとき

- ゲームを更新したら `index.html` と `sw.js` と `manifest.webmanifest` を同じコミットで同時に再アップロードする（`sw.js` だけ先に上げると新Service Workerが旧 `index.html` をキャッシュし、更新バナーがループしたり旧版が固定されたりします）（アイコンやmanifestが変わったときはそれらも。`ogp.png` は変更した場合のみ再アップロードし、無変更なら不要。ただし `ogp.png` はService Workerのキャッシュ対象外でX等のカード取得先のため、差し替えた時はアップロード必須）
- その際 `sw.js` の `CACHE_NAME` のバージョン番号を必ず上げ、本体の `APP_VERSION`（ページ下部表示）と揃える（現在：表示 v50／`sakuna-sumasuro-pwa-v50`）。上げないと古いキャッシュが表示され続けることがあります
- 本体 `index.html` を差し替える際は、公開版側の差し込みブロック `<!-- GA4:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- GA4:END (sakuna-sumasuro-pwa) -->`、`<!-- PWA:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA:END (sakuna-sumasuro-pwa) -->`、`<!-- PWA-SW:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA-SW:END (sakuna-sumasuro-pwa) -->`（マーカーには接尾辞 `(sakuna-sumasuro-pwa)` が付く）と og:/twitter: メタタグを保持する
- 更新が検知されると「新しいバージョンがあります」バナーが表示されます。再読み込みボタンはプレイ中（回転・ジャッジ・フリーズ中）は押せず、ゲーム終了後に押せます。「あとで」で閉じても、約10分後や次回検知時に再表示されます（直後のタブ往復では再表示されません）。同版ではバナーは出ません。オフライン起動時は更新確認失敗の警告は出ません。インストール済みアプリも、バナーから再読み込みするまでは旧版のままです

## ファイル構成

- `index.html` … ゲーム本体（画像等は埋め込み済みで自己完結。公開版用の差し込みとしてPWA用の `<!-- PWA:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA:END (sakuna-sumasuro-pwa) -->` と `<!-- PWA-SW:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- PWA-SW:END (sakuna-sumasuro-pwa) -->` のマーク付きブロックに加え、GA4計測用の `<!-- GA4:BEGIN (sakuna-sumasuro-pwa) -->`〜`<!-- GA4:END (sakuna-sumasuro-pwa) -->` ブロックが入り、画像埋め込みも含めて元のエクスポートとは差分があります）
- `manifest.webmanifest` … PWAマニフェスト
- `sw.js` … オフライン用Service Worker（CACHE_NAME: `sakuna-sumasuro-pwa-v50`。YouTube等のクロスオリジンはキャッシュしません）
- `icon-192.png` / `icon-512.png` … アプリアイコン（推しマーク🎀🐾）
- `ogp.png` … OGP／Twitterカード用画像（1200×630）

## クレジット

アイコンの絵文字画像はTwemoji（© Twitter, Inc and other contributors）を使用しています。CC BY 4.0（https://creativecommons.org/licenses/by/4.0/）
背景・配置を加えて使用しています。

<!-- v50: マーカー抽出は行頭一致（^<!-- ... -->$）で行うこと。本文コメント内にもマーカー文字列が現れるため、素朴な部分一致抽出は壊れます。 -->
