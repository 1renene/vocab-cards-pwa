# Wordly｜英文單字複習 PWA

手機優先的英文單字複習工具，支援多個獨立單字集、Excel/CSV 匯入、抽認卡、間隔複習與不熟標記。

## 本機啟動

```bash
npm install
npm run dev
```

開啟終端機顯示的網址即可使用。正式建置：

```bash
npm run build
npm run preview
```

## 多單字集

每個單字集有自己的名稱、考試/用途、單字與複習進度。例如可以建立：

- TOEIC 高頻單字
- 學校期中 Unit 3
- TOEFL Academic Vocabulary
- 旅行與日常會話

同一個單字可以匯入不同單字集，系統會分開保存熟悉度與不熟標記。

## 匯入格式

支援 `.xlsx`、`.xls` 與 `.csv`。第一個工作表或 CSV 第一列應包含：

- `word`（必要）
- `english_definition`（必要）
- `chinese_meaning`（必要）
- `part_of_speech`（選填）
- `example_sentence`（選填）
- `example_translation`（選填）
- `tags`（選填；可用分號分隔）
- `note`（選填）

匯入時會先預覽與檢查；可以建立新的單字集，也可以把內容加入既有單字集。

## 編輯單字

在「單字整理」中選擇「編輯」，可以修改英文單字、詞性、英文解釋、中文意思、例句、例句翻譯、標籤與備註。單字、英文解釋與中文意思為必填。系統會阻擋同一單字集內重複的「單字＋詞性」，並保留該單字原有的複習進度與不熟標記。

## 目前資料保存方式

目前使用瀏覽器 `localStorage`，重新整理或關閉瀏覽器後仍會保留。匯出功能可下載目前單字集的 CSV 備份。

Supabase 登入與跨裝置同步尚未接線；`.env.example` 已預留 URL 與 anon key 欄位，下一階段可在不改變單字集資料模型的前提下加入。
