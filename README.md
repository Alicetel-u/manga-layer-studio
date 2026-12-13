# Manga Motion | ローカル漫画動画スタジオ

1枚の漫画から分けたパーツを、動かせる短い動画にするソフト。人間とAIが同じプロジェクトを扱います。アカウントを作らず、画像・音声・書き出しはPC内で管理できます。

## コマアトリエ：漫画を作る

リポジトリをダウンロードして解凍し、[atelier/index.html](atelier/index.html) を Chrome・Edge で開きます。インストール・ログインは不要です。

- コマ一覧に複数の画像をドロップするか「画像からコマ追加」で、ファイル名の数字順（2 → 10）に1枚ずつコマにできます。絵はトリミングせず、コマの中央に収めます。未編集の初期サンプルは置き換え、それ以外は末尾へ追加します（末尾の空のコマを開いている場合はそこから入ります）。「戻す」でまとめて取り消せます。素材箱へ落とすと、今までどおり開いているコマの素材になります。
- コマのサムネイルから切り替え。素材箱はコマごとに整理でき、別のコマの素材も使えます。移動・拡大縮小・回転はプレビュー上、前後の順番はレイヤー欄でドラッグ。選択した素材は透過PNGで保存できます。
- 「カメラワーク」で寄る・引く・上下左右・固定などの動きを比較して選べます。キャラや小物にも、個別に動きを付けられます。元画像の吹き出しは描き直さず、必要に応じて画面固定にできます。
- 「音声編集」→「AIでセリフを読む」で、対象コマの画像を保存し、依頼文と一緒にAIへ渡します。返ってきたJSONを「台本を読み込む」で取り込み、読み取りミスを直して話者を選びます。効果音は読み上げ対象外です。アトリエからAIへの直接送信・自動OCRはありません。
- WAVを読み込むか、下記のローカル接続で Irodori の音声を生成できます。確定したセリフが途中で切れないようコマの尺を調整し、全コマを通して試聴できます。
- 「動画を書き出す」→ 範囲・画面サイズを選択 →「書き出し開始」。標準は全コマのMP4（H.264、音声がある場合はAAC、30fps）。正方形と9:16を選べます。縦長でも絵は切らず、中央の正方形に表示します。カメラ、レイヤーの動き、のえのリアクション、確定音声が入ります。全コマを書き出すと、通し再生と同じコマ切替が入ります。MP4は5分までで、H.264書き出しに非対応の環境には従来の「このコマ・正方形のWebM」があります。
- 通し再生の横で切り替えを選べます。標準は「ページめくり＋SE」（0.30秒、最後のコマにはなし）。セリフ付きのコマは最後の確定音声が終わって約0.08秒後にめくり、リアクションがあればその終了を待ちます。音声がないコマは設定した尺が基準。音なしのめくり・従来のカットも選べます。[めくり音の出典](atelier/assets/README.md)。
- 再生欄の「BGM」で手元の曲（MP3・WAV・M4A・OGG、12MBまで）を選べます。初期音量は60%。通し再生と全コマのMP4で作品全体に流れ、短い曲はループします。セリフとめくり音の前後だけ自動で音量を下げます。「既定曲にする」はそのブラウザーだけに保存します。保存した作品ファイルには選んだ曲が入るため、他人に渡す場合は曲も一緒に渡る点にご注意ください。アプリに曲は同梱していません。
- アトリエでは書き出し時に通信しません。[動画ライブラリとライセンス](atelier/vendor/README.md)。
- 作業内容は作品ファイル（`.koma.json`）に保存し、開き直せます。ソース変更後は `python atelier/build.py` で単体HTMLを再生成します（Pillow が必要）。

### コマアトリエと Irodori を接続する（任意）

対応するローカルの `irodori-cpu` 実行ファイルと GGUF モデルを用意します。「使う声」の設定は、実機のパスを指定した次の形式のJSONを任意の場所に保存してください。利用許可のある声だけ登録します。下記は設定例で、モデルや参照音声は同梱していません。

```json
{
  "binary": "C:/Irodori/irodori-cpu.exe",
  "model": "C:/Irodori/model.gguf",
  "voices": {"hero": {"file": "C:/Irodori/hero.voice.gguf"}}
}
```

`py -3 atelier/voice_bridge.py --config "C:/Irodori/voices.json"` で起動し、開いた画面（http://127.0.0.1:8767/）の音声編集で、話者の声IDに例なら `hero` を登録します。ローカル接続を使わない場合もWAVを手動で読み込めます。

## Windowsで開く

1. ZIPを展開。Python 3.10以上と、H.264エンコードを含むFFmpegを用意し、FFmpegをPATHに追加してください。PATHにない場合は環境変数 `MANGA_FFMPEG` に実行ファイルのフルパスを設定できます。
2. 展開先でPowerShellを開き、初回のみ `py -3 -m pip install -r requirements.txt`。Python Launcherがなければ `python -m pip install -r requirements.txt`。
3. **サンプルを開く：`Demo-Windows.cmd`**。**自分の漫画を作る：`Start-Windows.cmd`**。アプリが開かなければ http://127.0.0.1:8765/ をブラウザで開きます。黒いコマンド画面を閉じると終了します。
4. 別プロジェクトを開くときは、既に開いているサーバーを終了してから `Start-Windows.cmd "プロジェクトのフォルダ"`。

macOS・Linux：`python3 manga.py serve examples/demo-project --open`。Python環境で Pillow をインストールしておいてください。

## 画面で編集する

- 「＋コマ画像」で720×720の原稿を追加。「レイヤー」タブで透過PNGを載せ、画面上でドラッグするかX/Yを入力。倍率・回転・前後・不透明度・奥行きも指定できます。
- 「コマ」タブで尺・動き・強さを設定。切替はカット、クロスフェード、ページめくり風（動く境界＋影のある2Dワイプ）。初期の尺は3秒。切り替え部分は次のコマと重なります。
- 「音」タブで全体BGMと、コマごとのSE・台詞音声を設定。BGMの初期音量は60%、フェードなし。音声の試聴は音欄の個別プレイヤー、ミックスの確認は書き出したMP4で行います。
- 吹き出しは標準で奥行き0。読みにくくならないよう動かさず、キャラや小物の動きを強くします。背景には移動時の端露出を抑える拡大補正があります。フォーマット9:16では正方形を中央に収め、上下に余白を追加。セリフを勝手に切りません。
- 「保存」で再開用のプロジェクトを更新。「MP4を書き出す」で 720×720、または720×1280、H.264/AAC。コマを並べ替えるには上部の矢印を使います。

## Nano Banana 3 / Google Flow

[Google Flow公式ヘルプ](https://support.google.com/flow/answer/16729550?hl=ja)の Image Extract は、元絵から最大6枚の透過PNGを分離できるブラウザ機能です。**このソフトは、Flowへ無断送信せず、課金やブラウザ自動操作も行いません。FlowのImage Extract用公開APIは確認できていないため、直結はしていません。**

1. Flowで分解して、背景・キャラ・小物・吹き出しなどをPNGでダウンロード。
2. `examples/extracted/layers.json` と同じ形式でファイル名・種類・原稿サイズ・元の左上位置を指定。「分解PNG＋JSONを取込」からJSONとPNGをまとめて選択。既存のコマに取り込むと、そのコマのレイヤーだけを置き換えます。
3. PNGが原稿と同一キャンバスなら `x,y` 省略可。切り抜きサイズの場合は左上座標 `x,y` が必要です。位置がわからない場合は個別に読み込み、画面で配置できます。前後は `z` が大きいほど手前。任意で `depth, scale, rotation, opacity` を指定できます。分解時に隠れていた背景が未補完だと、動かした際に穴が出ます。背景は裏側を補完した1枚を使うのがおすすめです。
4. 外部アダプターがあれば `extract` で手放し運転できます。CLIが設定ファイル `{"command":[...]}` の引数に `--input <元絵PNG> --manifest <出力JSON>` を加え、同じ場所にPNGを書き出す外部処理を実行し、結果を自動配置します。Flowへの直結コマンドを同梱したものではありません。

役割は `background` / `character` / `prop` / `bubble` / `effect` / `other`。分解取り込みでは背景以外に実際の透明ピクセルを要求します。透明PNGでも見た目に市松模様を描き込んだ部分は自動検知しません。

## AIによる無人操作

PowerShellまたは端末（`python` は必要に応じ `py -3`）:

```text
python manga.py init projects/job --title "新しい漫画"
python manga.py add-panel projects/job panel.png
python manga.py import-layers projects/job layers/layers.json --panel PANEL_ID
python manga.py get projects/job
python manga.py asset projects/job bgm.wav
python manga.py put projects/job updated.json
python manga.py render projects/job final.mp4
```

`init/get/put/add-panel/import-layers/asset` はJSONを返します。パネルIDは `add-panel` または `get` の `panels[].id`。位置・順序・強さ・尺・画角・音声をまとめて更新するには `get` のJSONを変更して `put`。BGMは `{"asset":"assetの戻り値","volume":0.6,"at":0}`、コマSEは `panels[].sounds` に同形式、台詞は `panels[].dialogue` に `{"speaker":"名前","text":"台詞","asset":null,"volume":1,"at":0}`。音声ファイルの種類はWAV、MP3、M4A等。AIも画面も同じ `project.json` を参照します。`revision` が古い保存は拒否するため、画面の未保存編集は先に保存してください。

### ローカルREST API

起動中のプロジェクトに対して使用。ホストは `127.0.0.1:8765`。変更操作は `GET /api/session` で取得した `token` をヘッダ `X-Manga-Token` に指定し、JSON本文には `Content-Type: application/json` を設定。

| メソッド・パス | 内容 |
|---|---|
| GET /api/project | プロジェクト取得 |
| PUT /api/project | 取得後に変更したプロジェクトJSON全体を保存 |
| POST /api/assets | `{"name":"file.png","data":"Base64"}` → 素材IDを発行 |
| POST /api/layers/import | `{"panel":"既存IDまたはnull","manifest":{…},"files":{"front.png":"Base64"}}` |
| POST /api/render | 空JSON `{}` で保存済みプロジェクトをMP4へ |
| GET /api/exports/latest | 最新MP4を取得 |

プロジェクトの新規作成・外部分解・IrodoriはCLIで行います。書き出し・外部分解・音声生成は同時実行をロックし、処理中に重ねて要求すると拒否します（AIは終了を待って次のコマンドを送る）。動画描画と音声合成は順番に進みます。サーバーはLANへ公開せず、localhost専用です。

### Irodori-TTS

[Irodori-TTS公式CLI](https://github.com/Aratako/Irodori-TTS/blob/main/infer.py) を別途用意し、許可済み音声だけを利用してください。`examples/irodori.config.example.json` は実環境のPython、`infer.py`、ローカルモデルに書き換えます。日本語の台詞をプロジェクトに設定した後に実行：

```text
python manga.py voice projects/job PANEL_ID --index 0 --config irodori.json --reference approved-reference.wav
```

生成WAVはプロジェクトにコピーして台詞に割り当てます。今回はコマンド契約とWAVの割り当てをテスト済みですが、実モデルによる合成やイントネーションは未検証です。

## 同梱サンプルと検証

`examples/source/original.png` は同梱のデモ用1枚絵。`tests/fixture_extract.py` がこの絵に限り色をもとに背景／キャラ／ランタン／吹き出しに分けます。重ね戻した画素が元絵と一致すること、本物の透過チャンネルと切り抜き位置、3秒の動きとBGM＋SE、720×720動画、別途720×1280の複数コマ＋両切替を確認するテストです。

```text
python tests/e2e.py
```

サンプル用の分解は実際のFlow利用ではなく、既知のサンプル向けの検証用アダプターです。一般の1枚絵の分解結果はFlow等で作成してください。テストでは無断アップロードも音声クローンも行いません。

### のえのリアクション

素材箱の「のえのリアクション」から、開いているコマにだけ配置できます。クリックし直すと同じレイヤーを選択します。キャンバスで位置・サイズを変更でき、レイヤーの非表示・削除も通常どおりです。

- **ここ見て**：左下の固定レイヤーとしてコマ開始から少し遅れて登場し、右上を指します。
- **えっ？**：再生できる最後のセリフから約0.10秒後に登場します。音声なしは開始から0.35秒後。尺が足りない場合はリアクション分だけコマの表示を延長し、元の絵の動きは元の尺の終点で止まります。

どちらも透過・無音です。既存の作品へは自動挿入されません。位置・プリセットを含む作品ファイルは通常の保存と読み込みに対応します。この機能を含む版で開くとアニメーションになり、古い版では静止画として表示されます。
