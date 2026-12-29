/**
 * ========================================================================================
 * 智慧班級座位編排系統 (Seating Master) - 雲端 Google Apps Script API 設定檔
 * 檔案名稱: api.ts
 * 說明:
 *  此處存放 Seating Master 連接 Google Sheets 雲端授權資料庫的 Web App URL。
 *  當您依照 Code.gs 完成部署後，請將取得的「網路應用程式網址 (Web App URL)」填入下方變數中。
 * ========================================================================================
 */

export * from './src/services/api.ts';

// 若您已部署 Google Apps Script，請將下方網址替換為您的真實 Web App URL：
// 例如: "https://script.google.com/macros/s/AKfycbx.../exec"
export const GOOGLE_APPS_SCRIPT_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbxhropSKdjQvippY8XNLa7fBQIW9ZMEK3f27dlQriRFQ7ALUy3Wzhg1LUu0e7PO3_a-/exec';
