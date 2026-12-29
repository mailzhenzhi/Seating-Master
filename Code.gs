/**
 * ========================================================================================
 * 智慧班級座位編排系統 - 雲端授權管理中心 Google Apps Script
 * 檔案名稱: Code.gs
 *
 * 說明：
 *  1. 產生 5000 組打亂且符合演算法 Checksum 的「全英文」正式金鑰 (XXXX-XXXX-XXXX-XXXX)。
 *  2. 新增【管理員核准啟用 (請打勾啟用)】核取方塊欄位：管理員必須在試算表中打勾，該組金鑰方可被軟體啟用！
 *  3. 初始狀態全部設定為「未啟用」且「未打勾」，其他欄位（綁定識別碼、生效起始日、到期日、啟用時間、使用者、備註）
 *     全部為空白，方便管理員完全自主自訂與選擇。
 *  4. 授權生效起始日 (Effective_Date) 與 授權到期日 (Expire_Date) 均套用「日期驗證 (Date Validation)」，
 *     管理員在 Google 試算表中只要「雙擊儲存格」即可直接彈出互動日曆挑選日期！
 *  5. 首次啟用時間 (Actual_Activation_Date)：使用者在軟體輸入金鑰啟用時，系統自動寫入實際時間。
 * ========================================================================================
 */

var SHEET_NAME = "Licenses";
// 26 個全英文大寫字母
var CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
var SALT = "CAMPUS_SEATING_MASTER_ALL_ALPHA_SALT";

// 授權狀態中文選項
var STATUS_ACTIVE = "正常啟用";
var STATUS_UNACTIVATED = "未啟用";
var STATUS_EXPIRED = "已過期";
var STATUS_BANNED = "已停用";

/**
 * 與前端軟體完全一致的全英文 Checksum 校驗碼計算公式
 */
function calculateChecksum(payload14) {
  var sum1 = 0;
  var sum2 = 0;

  for (var i = 0; i < payload14.length; i++) {
    var val = CHARSET.indexOf(payload14[i]);
    var saltVal = SALT.charCodeAt(i % SALT.length);
    sum1 = (sum1 + val * (i + 5) + saltVal * 7) % 26;
    sum2 = (sum2 * 31 + val * 17 + saltVal * 13) % 26;
  }

  return CHARSET[sum1] + CHARSET[sum2];
}

/**
 * 產生一組打亂且合乎編碼規定的全英文金鑰: XXXX-XXXX-XXXX-XXXX (16 個純英文字母)
 */
function generateSingleValidKey() {
  var p = "";
  for (var i = 0; i < 14; i++) {
    p += CHARSET[Math.floor(Math.random() * CHARSET.length)];
  }
  var check2 = calculateChecksum(p);
  var full16 = p + check2;
  return full16.substring(0, 4) + "-" + full16.substring(4, 8) + "-" + full16.substring(8, 12) + "-" + full16.substring(12, 16);
}

/**
 * 第一次使用請在 Apps Script 上方選取「setupDatabase」，並點擊「執行」！
 * 將自動清空或建立 "Licenses" 工作表，並批次寫入 5000 組全英文金鑰。
 * B 欄為【管理員核准啟用】互動勾選框（預設未勾選，必須打勾後該組金鑰方可使用）。
 */
function setupDatabase() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  } else {
    sheet.clear();
  }

  // 1. 中文欄位標題 (英文欄位名稱註解)
  var headers = [
    "授權序號 (License_Key)",
    "管理員核准啟用 (請打勾啟用)",
    "授權狀態 (Status)",
    "綁定識別碼 (Bound_UUID)",
    "授權生效起始日 (Effective_Date)",
    "授權到期日 (Expire_Date)",
    "首次啟用時間 (Actual_Activation_Date)",
    "授權使用者姓名 (User_Name)",
    "行政備註 (Remark)"
  ];

  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

  // 標題列格式化 (深海藍底白字)
  var headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setBackground("#1E3A8A")
             .setFontColor("#FFFFFF")
             .setFontWeight("bold")
             .setHorizontalAlignment("center")
             .setVerticalAlignment("middle");
  sheet.setRowHeight(1, 40);

  // 2. 批次建立 5000 組全英文金鑰，B 欄預設為 false (未勾選)
  var TOTAL_KEYS = 5000;
  var BATCH_SIZE = 1000;
  var keySet = {};
  var allRows = [];

  Logger.log("開始批次生成 5000 組全英文打亂金鑰（B欄核准勾選框預設未勾選，需手動打勾方可使用）...");

  while (allRows.length < TOTAL_KEYS) {
    var key = generateSingleValidKey();
    if (!keySet[key]) {
      keySet[key] = true;
      allRows.push([
        key,
        false, // B 欄：核准勾選框（預設未打勾，必須管理員勾選才可使用）
        STATUS_UNACTIVATED, // C 欄：狀態
        "", // D 欄：綁定 UUID
        "", // E 欄：生效起始日
        "", // F 欄：到期日
        "", // G 欄：首次啟用時間
        "", // H 欄：使用者姓名
        ""  // I 欄：備註
      ]);
    }
  }

  // 分批寫入避免 Google Sheets 超時
  for (var b = 0; b < TOTAL_KEYS; b += BATCH_SIZE) {
    var chunk = allRows.slice(b, b + BATCH_SIZE);
    sheet.getRange(b + 2, 1, chunk.length, headers.length).setValues(chunk);
    Logger.log("已寫入 " + (b + chunk.length) + " / " + TOTAL_KEYS + " 筆全英文金鑰...");
  }

  // 3. 設定 B 欄為【核取方塊 (Checkbox)】驗證
  var checkboxRule = SpreadsheetApp.newDataValidation()
    .requireCheckbox()
    .build();
  sheet.getRange("B2:B5005").setDataValidation(checkboxRule);

  // 4. 設定 C 欄狀態下拉選單驗證：正常啟用, 未啟用, 已過期, 已停用
  var statusList = [STATUS_ACTIVE, STATUS_UNACTIVATED, STATUS_EXPIRED, STATUS_BANNED];
  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(statusList, true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange("C2:C5005").setDataValidation(statusRule);

  // 5. 設定「授權生效起始日 (E欄)」與「授權到期日 (F欄)」為【日期驗證 (Date Validation)】
  //    雙擊儲存格即可直接彈出互動日曆挑選日期！
  var dateRule = SpreadsheetApp.newDataValidation()
    .requireDate()
    .setAllowInvalid(true)
    .setHelpText("請雙擊以開啟日曆挑選日期，或手動輸入 YYYY-MM-DD")
    .build();
  sheet.getRange("E2:F5005").setDataValidation(dateRule);
  sheet.getRange("E2:F5005").setNumberFormat("yyyy-mm-dd");

  // 6. 設定「首次啟用時間 (G欄)」為日期時間格式
  sheet.getRange("G2:G5005").setNumberFormat("yyyy-mm-dd hh:mm:ss");

  // 7. 設定欄寬與對齊
  sheet.setColumnWidth(1, 220); // 授權序號
  sheet.setColumnWidth(2, 190); // 管理員核准啟用 (勾選框)
  sheet.setColumnWidth(3, 120); // 授權狀態
  sheet.setColumnWidth(4, 260); // 綁定識別碼
  sheet.setColumnWidth(5, 160); // 授權生效起始日
  sheet.setColumnWidth(6, 160); // 授權到期日
  sheet.setColumnWidth(7, 210); // 首次啟用時間
  sheet.setColumnWidth(8, 180); // 授權使用者姓名
  sheet.setColumnWidth(9, 220); // 行政備註

  sheet.getRange("A2:A5005").setHorizontalAlignment("center").setFontFamily("Consolas");
  sheet.getRange("B2:B5005").setHorizontalAlignment("center");
  sheet.getRange("C2:C5005").setHorizontalAlignment("center").setFontWeight("bold");
  sheet.getRange("D2:D5005").setHorizontalAlignment("center").setFontFamily("Consolas");
  sheet.getRange("E2:G5005").setHorizontalAlignment("center");

  // 8. 中文條件格式化高亮顏色
  var ruleActive = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(STATUS_ACTIVE)
    .setBackground("#DCFCE7")
    .setFontColor("#15803D")
    .setRanges([sheet.getRange("C2:C5005")])
    .build();

  var ruleUnactivated = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(STATUS_UNACTIVATED)
    .setBackground("#E0F2FE")
    .setFontColor("#0369A1")
    .setRanges([sheet.getRange("C2:C5005")])
    .build();

  var ruleExpired = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(STATUS_EXPIRED)
    .setBackground("#FEF3C7")
    .setFontColor("#B45309")
    .setRanges([sheet.getRange("C2:C5005")])
    .build();

  var ruleBanned = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(STATUS_BANNED)
    .setBackground("#FEE2E2")
    .setFontColor("#B91C1C")
    .setRanges([sheet.getRange("C2:C5005")])
    .build();

  sheet.setConditionalFormatRules([ruleActive, ruleUnactivated, ruleExpired, ruleBanned]);

  Logger.log("授權資料庫初始化完畢！B 欄已設為核取方塊（管理員必須勾選後金鑰才可啟用）！");
}

/**
 * 輔助函數：日期轉 YYYY-MM-DD
 */
function formatDateString(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || "GMT+8", "yyyy-MM-dd");
  }
  return String(val);
}

/**
 * 核心授權驗證與啟用處理邏輯 (支援 TextFinder 秒查與單次批次寫入)
 */
function handleVerifyLicense(requestData) {
  var lock = LockService.getScriptLock();
  lock.tryLock(3000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return createJsonResponse({ success: false, message: "無法啟用。" });
    }

    var licenseKey = (requestData.licenseKey || "").trim().toUpperCase();
    var boundUuid = (requestData.boundUuid || "").trim();
    var userName = (requestData.userName || "").trim();

    if (!licenseKey) {
      return createJsonResponse({ success: false, message: "無法啟用。" });
    }

    // 1. 使用 Google Sheets 原生 C++ TextFinder 索引秒查 (從 3000ms 降至 30ms)
    var finder = sheet.getRange("A:A").createTextFinder(licenseKey).matchEntireCell(true).findNext();
    if (!finder) {
      return createJsonResponse({
        success: false,
        message: "無法啟用。"
      });
    }

    var rowIndex = finder.getRow();
    if (rowIndex <= 1) {
      return createJsonResponse({
        success: false,
        message: "無法啟用。"
      });
    }

    // 2. 只讀取該單一行 9 欄資料 (極速 ~20ms，不再下載 5000 行)
    var row = sheet.getRange(rowIndex, 1, 1, 9).getValues()[0];
    var isApproved = row[1]; // B 欄：管理員核准啟用勾選
    var currentStatus = String(row[2] || "").trim(); // C 欄：狀態
    var currentUuid = String(row[3] || "").trim(); // D 欄：UUID
    var effectiveDateVal = row[4]; // E 欄：生效起始日
    var expireDateVal = row[5]; // F 欄：到期日
    var actualActivationDateVal = row[6]; // G 欄：首次啟用時間
    var currentUserName = String(row[7] || "").trim(); // H 欄：使用者姓名

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    // 【核心檢驗 0】：管理員是否已在資料庫「勾選啟用」！
    if (isApproved !== true && String(isApproved).toUpperCase() !== "TRUE") {
      return createJsonResponse({
        success: false,
        message: "無法啟用。",
        data: { status: "UNACTIVATED" }
      });
    }

    // 1. 檢查是否遭停用
    if (currentStatus === STATUS_BANNED) {
      return createJsonResponse({
        success: false,
        message: "無法啟用。",
        data: { status: "BANNED" }
      });
    }

    // 2. 檢查授權生效起始日
    if (effectiveDateVal) {
      var effDate = effectiveDateVal instanceof Date ? effectiveDateVal : new Date(effectiveDateVal);
      if (!isNaN(effDate.getTime()) && today < effDate) {
        var effStr = formatDateString(effDate);
        return createJsonResponse({
          success: false,
          message: "此金鑰尚未到達授權生效起始日（生效日：" + effStr + "），目前尚無法啟用！",
          data: { effectiveDate: effStr, status: "UNACTIVATED" }
        });
      }
    }

    // 3. 檢查授權到期日
    if (expireDateVal && String(expireDateVal).toUpperCase() !== "PERMANENT") {
      var expDate = expireDateVal instanceof Date ? expireDateVal : new Date(expireDateVal);
      if (!isNaN(expDate.getTime()) && today > expDate) {
        sheet.getRange(rowIndex, 3).setValue(STATUS_EXPIRED);
        var expStr = formatDateString(expDate);
        return createJsonResponse({
          success: false,
          message: "此授權序號已於 " + expStr + " 到期，請聯絡發行單位續約。",
          data: { expireDate: expStr, status: "EXPIRED" }
        });
      }
    }

    // 4. 首次啟用處理：登記硬體 UUID、設定狀態為「正常啟用」、登記首次啟用時間
    if (currentStatus === STATUS_UNACTIVATED || !currentUuid) {
      var nowTime = new Date();
      var finalActTime = actualActivationDateVal ? actualActivationDateVal : nowTime;
      var finalUserName = (userName && !currentUserName) ? userName : (currentUserName || "正式授權用戶");

      // 單次批次寫入 C 到 H 欄 (1 次 API 呼叫，不再跑多次 round-trip，省下 1 秒)
      sheet.getRange(rowIndex, 3, 1, 6).setValues([[
        STATUS_ACTIVE,
        boundUuid,
        row[4],
        row[5],
        finalActTime,
        finalUserName
      ]]);

      currentStatus = STATUS_ACTIVE;
      currentUuid = boundUuid;
      currentUserName = finalUserName;
      actualActivationDateVal = finalActTime;
    } else {
      // 已啟用之序號：比對硬體 UUID 是否一致
      if (currentUuid && boundUuid && currentUuid !== boundUuid) {
        return createJsonResponse({
          success: false,
          message: "無法啟用。",
          data: { status: "BANNED" }
        });
      }
    }

    var token = Utilities.computeHmacSha256Signature(licenseKey + ":" + boundUuid, SALT);
    var tokenHex = token.map(function(b) {
      return ("0" + (b & 0xFF).toString(16)).slice(-2);
    }).join("");

    return createJsonResponse({
      success: true,
      message: "授權驗證與啟用成功！",
      data: {
        licenseKey: licenseKey,
        status: "ACTIVE",
        boundUuid: currentUuid,
        userName: currentUserName || userName || "正式授權用戶",
        effectiveDate: formatDateString(effectiveDateVal),
        expireDate: formatDateString(expireDateVal) || "PERMANENT",
        activationDate: formatDateString(actualActivationDateVal) || new Date().toISOString(),
        remark: String(row[8] || ""),
        token: tokenHex
      }
    });

  } catch (err) {
    return createJsonResponse({ success: false, message: "無法啟用。" });
  } finally {
    lock.releaseLock();
  }
}

/**
 * 雲端 Web App API 端點 (POST 請求)
 */
function doPost(e) {
  try {
    var requestData = JSON.parse(e.postData.contents);
    return handleVerifyLicense(requestData);
  } catch (err) {
    return createJsonResponse({ success: false, message: "無法啟用。" });
  }
}

/**
 * 雲端 Web App API 端點 (GET 請求測試連線與快速驗證)
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === "verify") {
    return handleVerifyLicense(e.parameter);
  }

  return createJsonResponse({
    success: true,
    message: "智慧班級座位編排系統 - 授權中心運作正常。",
    timestamp: new Date().toISOString()
  });
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
