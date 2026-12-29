import { ClassData, Student } from '../types/seating';
import {
  fetchTaiwanStandardTime,
  formatTaiwanFullDateTime,
  formatTaiwanTitleTimeStr,
} from './taiwanTime';

export function getStudentNameStyle(name: string, cols: number, rows: number) {
  const len = name ? name.trim().length : 0;

  let baseFontSize = 21;
  if (cols <= 5) {
    baseFontSize = 23;
  } else if (cols === 6) {
    baseFontSize = 21;
  } else if (cols === 7) {
    baseFontSize = 19;
  } else {
    baseFontSize = 17;
  }

  if (rows >= 7) {
    baseFontSize = Math.max(14, baseFontSize - 1);
  }

  let fontSize = baseFontSize;
  let letterSpacing = '2px';

  if (len <= 2) {

    fontSize = baseFontSize + 2;
    letterSpacing = cols >= 8 ? '4px' : '6px';
  } else if (len === 3) {

    fontSize = baseFontSize;
    letterSpacing = cols >= 8 ? '1.5px' : '2.5px';
  } else if (len === 4) {

    fontSize = Math.max(14, baseFontSize - 3);
    letterSpacing = '0.5px';
  } else {

    fontSize = Math.max(12, baseFontSize - 5);
    letterSpacing = '0px';
  }

  return {
    fontSize: `${fontSize}px`,
    letterSpacing,
    fontWeight: 'normal',
  };
}

export function generatePrintableHtmlContent(
  classData: ClassData,
  perspective: 'teacher' | 'student' = 'teacher',
  includeTipBanner: boolean = false,
  printDate?: Date
): string {
  const { rows, cols, seats, students, cadres, name } = classData;

  const now = printDate || new Date();
  const timeStr = formatTaiwanTitleTimeStr(now);
  const documentTitle = `${name}_座位表_${timeStr}`;

  const dateTimeFormatted = formatTaiwanFullDateTime(now);

  const getCadreStudentIds = (c: any): string[] => {
    if (c.studentIds && c.studentIds.length > 0) return c.studentIds;
    return c.studentId ? [c.studentId] : [];
  };

  const cadreSummaries = cadres.map((c) => {
    const studentIds = getCadreStudentIds(c);
    const assignedStudents = studentIds
      .map((sid) => students.find((item) => item.id === sid))
      .filter((s): s is Student => s !== undefined);

    const names = assignedStudents.map((s) => s.name).join('、');
    const seatNumbers = assignedStudents
      .map((s) => (s.seatNumber < 10 ? `0${s.seatNumber}` : `${s.seatNumber}`))
      .join('、');

    return {
      title: c.title,
      names: names || '　',
      seatNumbers: seatNumbers || '　',
    };
  });

  const renderedRows = perspective === 'student'
    ? [...Array(rows).keys()]
    : [...Array(rows).keys()].reverse();

  const renderedCols = perspective === 'student'
    ? [...Array(cols).keys()].reverse()
    : [...Array(cols).keys()];

  const cellHeight = rows <= 4 ? '68px' : rows === 5 ? '60px' : rows === 6 ? '52px' : '44px';
  const seatNumFontSize = rows <= 5 ? '16px' : '15px';

  let tableRowsHtml = '';
  renderedRows.forEach((r) => {
    tableRowsHtml += '<tr>';
    renderedCols.forEach((c) => {
      const cell = seats[r][c];
      const student = cell.studentId
        ? students.find((s) => s.id === cell.studentId)
        : null;

      if (cell.isAisle) {
        tableRowsHtml += `
          <td style="border:1px solid #000000; height:${cellHeight}; text-align:center; background-color:#f5f5f5; color:#888888; font-size:14px; font-weight:normal;">
            走道
          </td>`;
      } else if (cell.isEmpty || !student) {
        tableRowsHtml += `
          <td style="border:1px solid #000000; height:${cellHeight}; text-align:center; background-color:#ffffff; vertical-align:middle; padding:2px;">
            <span style="font-size:14px; color:#666666; font-style:italic; font-weight:normal; letter-spacing:1px;">(空位)</span>
          </td>`;
      } else {
        const nameStr = student.name;
        const nameStyle = getStudentNameStyle(nameStr, cols, rows);

        tableRowsHtml += `
          <td style="border:1px solid #000000; height:${cellHeight}; text-align:center; padding:2px; background-color:#ffffff; vertical-align:middle;">
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; width:100%; line-height:1.2;">
              <div style="font-size:${seatNumFontSize}; font-weight:normal; color:#000000; margin-bottom:2px;">${student.seatNumber}</div>
              <div style="font-size:${nameStyle.fontSize}; font-weight:normal; color:#000000; letter-spacing:${nameStyle.letterSpacing}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; word-break:break-all;">
                ${nameStr}
              </div>
            </div>
          </td>`;
      }
    });
    tableRowsHtml += '</tr>';
  });

  const podiumHtml = `
    <div style="display:flex; justify-content:center; margin-top:6px; margin-bottom:6px;">
      <div style="border:1px solid #000000; padding:3px 36px; font-size:17px; letter-spacing:8px; font-weight:normal; color:#000000; background-color:#ffffff; text-align:center;">
        講台
      </div>
    </div>`;

  let cadreRowsHtml = '';
  if (cadreSummaries.length > 0) {
    cadreSummaries.forEach((item) => {
      cadreRowsHtml += `
        <tr>
          <td style="border:1px solid #000000; padding:4px 8px; font-size:15px; font-weight:normal; color:#000000; text-align:center;">${item.title}</td>
          <td style="border:1px solid #000000; padding:4px 8px; font-size:15px; font-weight:normal; color:#000000; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${item.names}</td>
          <td style="border:1px solid #000000; padding:4px 8px; font-size:15px; font-weight:normal; color:#000000; text-align:center; white-space:nowrap;">${item.seatNumbers}</td>
        </tr>`;
    });
  } else {
    cadreRowsHtml = `
      <tr>
        <td colspan="3" style="border:1px solid #000000; padding:6px; text-align:center; color:#666666; font-weight:normal; font-size:14px;">尚未指派幹部名單</td>
      </tr>`;
  }

  const tipBannerHtml = includeTipBanner ? `
    <div class="no-print print-tip">
      <span>💡 提示：按鍵盤 <strong>Ctrl + P</strong> (Mac: <strong>Cmd + P</strong>)，並將目的地選為<strong>「另存為 PDF」</strong>即可輸出最高清晰度向量 PDF。</span>
      <button class="print-btn" onclick="updatePrintTime(); window.print();">列印 / 存為 PDF</button>
    </div>` : '';

  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="utf-8" />
  <title>${documentTitle}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0 auto;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: "DFKai-SB", "BiauKai", "標楷體", "Kaiti TC", "STKaiti", "KaiTi", serif;
      width: 100%;
      max-width: 794px;
    }
    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none !important;
      }
    }
    .print-tip {
      background: #f0f7ff;
      border: 1px solid #c8e1ff;
      padding: 10px 16px;
      margin: 12px auto;
      max-width: 794px;
      font-size: 13px;
      color: #004499;
      font-family: sans-serif;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .print-btn {
      background: #0066cc;
      color: #fff;
      border: none;
      padding: 6px 14px;
      border-radius: 4px;
      cursor: pointer;
      font-weight: bold;
    }
    .a4-container {
      width: 100%;
      max-width: 794px;
      padding: 12px 16px;
      box-sizing: border-box;
      background: #ffffff;
      margin: 0 auto;
    }
  </style>
</head>
<body>
  ${tipBannerHtml}
  <div class="a4-container">
    <!-- 1. 頁首區塊：列印時間 -->
    <div style="text-align:left; font-size:14px; color:#000000; font-weight:bold; margin-bottom:4px;">
      列印時間：<span id="print-time-value">${dateTimeFormatted}</span>
    </div>

    <!-- 2. 班級座位表標題 (加粗) -->
    <div style="text-align:center; margin-bottom:8px;">
      <h1 style="font-size:28px; font-weight:bold; letter-spacing:4px; color:#000000; margin:0;">
        ${name} 座位表
      </h1>
    </div>

    ${perspective === 'student' ? podiumHtml : ''}

    <div style="width:100%; margin-top:4px; margin-bottom:8px;">
      <table style="width:100%; border-collapse:collapse; border:1px solid #000000; table-layout:fixed;">
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>
    </div>

    ${perspective === 'teacher' ? podiumHtml : ''}

    <!-- 3. 班級幹部名單區塊 (標題與表頭加粗) -->
    <div style="margin-top:10px; margin-bottom:4px; width:100%; display:flex; flex-direction:column; align-items:center;">
      <div style="text-align:center; margin-bottom:6px;">
        <span style="font-size:20px; font-weight:bold; letter-spacing:2px; color:#000000;">
          ${name} 幹部名單
        </span>
      </div>
      <div style="width:100%; display:flex; justify-content:center;">
        <table style="width:92%; max-width:680px; margin:0 auto; border-collapse:collapse; border:1px solid #000000; table-layout:fixed; text-align:center;">
          <thead>
            <tr style="background-color:#ffffff;">
              <th style="border:1px solid #000000; padding:4px 8px; font-size:16px; font-weight:bold; color:#000000; width:32%; text-align:center;">職稱</th>
              <th style="border:1px solid #000000; padding:4px 8px; font-size:16px; font-weight:bold; color:#000000; width:46%; text-align:center;">姓名</th>
              <th style="border:1px solid #000000; padding:4px 8px; font-size:16px; font-weight:bold; color:#000000; width:22%; text-align:center;">座號</th>
            </tr>
          </thead>
          <tbody>
            ${cadreRowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  </div>
  <script>
    function formatPrintDateTime(d) {
      var year = d.getFullYear();
      var month = String(d.getMonth() + 1).padStart(2, '0');
      var day = String(d.getDate()).padStart(2, '0');
      var hours24 = d.getHours();
      var dayPeriod = hours24 >= 12 ? '下午' : '上午';
      var hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
      var hour = String(hours12).padStart(2, '0');
      var minute = String(d.getMinutes()).padStart(2, '0');
      return year + '/' + month + '/' + day + ' ' + dayPeriod + ' ' + hour + ':' + minute;
    }
    function updatePrintTime() {
      var el = document.getElementById('print-time-value');
      if (el) el.textContent = formatPrintDateTime(new Date());
    }
    window.addEventListener('beforeprint', updatePrintTime);
  </script>
</body>
</html>`;
}

export async function downloadPrintableHtml(
  classDataOrId: ClassData | string,
  perspectiveOrName: 'teacher' | 'student' | string = 'teacher',
  autoOpen: boolean = false,
  preOpenedWindow?: Window | null
): Promise<{ url: string; fileName: string; opened: boolean }> {
  let fullHtml = '';
  let className = '班級';

  const now = await fetchTaiwanStandardTime();
  const timeStr = formatTaiwanTitleTimeStr(now);

  if (typeof classDataOrId === 'object' && classDataOrId.name) {
    className = classDataOrId.name;
    const pers = (perspectiveOrName === 'student' ? 'student' : 'teacher') as 'teacher' | 'student';
    fullHtml = generatePrintableHtmlContent(classDataOrId, pers, true, now);
  } else {
    const element = document.getElementById(classDataOrId as string);
    if (!element) {
      throw new Error('找不到離線 HTML 匯出容器');
    }
    className = typeof perspectiveOrName === 'string' ? perspectiveOrName : '座位表';
    fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${className}_座位表_${timeStr}</title></head><body>${element.outerHTML}</body></html>`;
  }

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const fileName = `${className}_座位表_${timeStr}.html`;

  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (preOpenedWindow && !preOpenedWindow.closed) {
    try {
      preOpenedWindow.close();
    } catch {}
  }

  return { url, fileName, opened: false };
}
