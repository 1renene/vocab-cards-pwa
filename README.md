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

## Supabase 登入與跨裝置同步

資料預設保存在瀏覽器 `localStorage`。設定 Supabase 後，可用 Email magic link 登入，把單字集和複習進度同步到自己的帳號。

### Supabase 專案設定

1. 在 Supabase 專案的 SQL Editor 執行 [`supabase/schema.sql`](supabase/schema.sql)。資料表啟用 RLS，每個登入者只能讀寫自己的資料。
2. 在 Authentication > URL Configuration，將 Site URL 設為 `https://1renene.github.io/vocab-cards-pwa/`，並把此網址加入 Redirect URLs。測試本機時也加入 `http://localhost:5173/`。
3. 本機開發時複製 `.env.example` 為 `.env.local`，填入 Project URL 與 Publishable key：

   ```env
   VITE_SUPABASE_URL=https://你的-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

4. GitHub Pages 部署時，在 repo 的 Settings > Secrets and variables > Actions 新增 repository secrets：`VITE_SUPABASE_URL` 與 `VITE_SUPABASE_PUBLISHABLE_KEY`。修改 secrets 後需重新執行 Pages workflow。

Publishable key 是瀏覽器端使用的公開金鑰，權限由 RLS 保護。絕不可將 `service_role` key 或資料庫密碼放進前端、`.env` 或 GitHub Actions 的 `VITE_` 變數。

### 首次同步

登入後，若本機與雲端各有資料，Wordly 會詢問要採用哪一份。選擇本機資料會上傳並取代雲端版本；選擇雲端資料會下載並取代目前裝置上的 Wordly 資料。這是整份資料的單向選擇，不會自動合併兩份內容。使用其他裝置前，請先在原裝置登入並完成首次上傳。
