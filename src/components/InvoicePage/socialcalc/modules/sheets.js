// Sheet management and data functions
const SocialCalc = new Proxy({}, {
  get: (target, prop) => {
    const sc = typeof window !== "undefined" && window.SocialCalc 
      ? window.SocialCalc 
      : (typeof global !== "undefined" && global.SocialCalc ? global.SocialCalc : null);
    if (sc) {
      const val = sc[prop];
      if (typeof val === "function") {
        return val.bind(sc);
      }
      return val;
    }
    return undefined;
  },
  set: (target, prop, value) => {
    const sc = typeof window !== "undefined" && window.SocialCalc 
      ? window.SocialCalc 
      : (typeof global !== "undefined" && global.SocialCalc ? global.SocialCalc : null);
    if (sc) {
      sc[prop] = value;
      return true;
    }
    return false;
  }
});

function ensureAllSheetsInCache(control) {
  if (!control?.workbook?.sheetArr || !SocialCalc.Formula?.SheetCache) return;

  for (const sheetId of Object.keys(control.workbook.sheetArr)) {
    const sheet = control.workbook.sheetArr[sheetId]?.sheet;
    if (!sheet) continue;
    const name = SocialCalc.Formula.NormalizeSheetName
      ? SocialCalc.Formula.NormalizeSheetName(sheet.sheetname || sheetId)
      : (sheet.sheetname || sheetId).toLowerCase();
    SocialCalc.Formula.SheetCache.sheets[name] = {
      sheet,
      name,
    };
  }
}

function ensureSheetStatusCallback(control, sheet) {
  if (!control?.workbook?.spreadsheet?.editor || !sheet) return;
  const editor = control.workbook.spreadsheet.editor;
  if (!sheet.statuscallback) {
    sheet.statuscallback = SocialCalc.EditorSheetStatusCallback;
    sheet.statuscallbackparams = editor;
  }
}

function refreshCheckbookBalanceCells(editor, sheet) {
  if (!editor || !sheet) return;

  for (let row = 7; row <= 38; row++) {
    const coord = `E${row}`;
    const cell = sheet.cells[coord];
    if (!cell || cell.datatype !== "f") continue;

    delete cell.displaystring;

    if (editor.context?.sheetobj !== sheet) continue;

    try {
      const cr = SocialCalc.coordToCr(coord);
      const cellEl = SocialCalc.GetEditorCellElement(editor, cr.row, cr.col);
      if (cellEl) {
        editor.ReplaceCell(cellEl, cr.row, cr.col);
      }
    } catch (e) {
      // ignore missing DOM cells off-screen
    }
  }
}

export function runRecalcSynchronously(sheet) {
  if (!sheet || !SocialCalc.RecalcTimerRoutine) return;

  SocialCalc.RecalcClearTimeout();

  const scri = SocialCalc.RecalcInfo;
  scri.sheet = sheet;
  scri.currentState = scri.state.start_calc;

  if (sheet.statuscallback) {
    sheet.statuscallback(scri, "calcstart", null, sheet.statuscallbackparams);
  }

  let guard = 0;
  while (scri.sheet === sheet && guard++ < 100000) {
    SocialCalc.RecalcTimerRoutine();
  }
}

export function recalculateCheckbookAfterEdit(control, coord) {
  if (!control || !coord) return;

  const col = coord.replace(/[0-9]/g, "");
  if (col !== "D" && coord !== "E6") return;

  const sheetId = control.currentSheetButton?.id;
  if (!sheetId) return;

  const sheet = control.workbook.sheetArr[sheetId]?.sheet;
  const editor = control.workbook.spreadsheet?.editor;
  if (!sheet || !editor) return;

  ensureSheetStatusCallback(control, sheet);
  if (!sheet.attribs) {
    sheet.attribs = {};
  }
  sheet.attribs.needsrecalc = "yes";
  sheet.recalconce = true;

  runRecalcSynchronously(sheet);

  if (editor.context?.sheetobj === sheet) {
    refreshCheckbookBalanceCells(editor, sheet);
    editor.ScheduleRender();
  }
}

export function recalculateSheetById(sheetId) {
  const control = SocialCalc.GetCurrentWorkBookControl();
  if (!control?.workbook?.sheetArr?.[sheetId]?.sheet) {
    return;
  }

  const sheet = control.workbook.sheetArr[sheetId].sheet;
  ensureSheetStatusCallback(control, sheet);

  if (!sheet.attribs) {
    sheet.attribs = {};
  }
  sheet.attribs.needsrecalc = "yes";
  sheet.recalconce = true;
  sheet.ScheduleSheetCommands("recalc", false, false);
}

export function recalculateActiveSheet() {
  const control = SocialCalc.GetCurrentWorkBookControl();
  const sheetId = control?.currentSheetButton?.id;
  if (!sheetId) return;
  recalculateSheetById(sheetId);
}

export function activateFooterButton(index) {
  if (index === SocialCalc.oldBtnActive) return;
  var control = SocialCalc.GetCurrentWorkBookControl();

  var sheets = [];
  for (var key in control.sheetButtonArr) {
    //console.log(key);
    sheets.push(key);
  }
  var spreadsheet = control.workbook.spreadsheet;
  var ele = document.getElementById(spreadsheet.formulabarDiv.id);
  if (ele) {
    SocialCalc.ToggleInputLineButtons(false);
    var input = ele.firstChild;
    input.style.display = "none";
    spreadsheet.editor.state = "start";
  }
  SocialCalc.WorkBookControlActivateSheet(sheets[index - 1]);

  SocialCalc.oldBtnActive = index;
  setTimeout(() => {
    recalculateWorkbook();
  }, 100);
}

export function viewFile(filename, data) {
  SocialCalc.WorkBookControlInsertWorkbook(data);

  SocialCalc.GetCurrentWorkBookControl().workbook.spreadsheet.editor.state =
    "start";

  setTimeout(() => {
    recalculateWorkbook();
  }, 400);

  window.setTimeout(function () {
    SocialCalc.ScrollRelativeBoth(
      SocialCalc.GetCurrentWorkBookControl().workbook.spreadsheet.editor,
      1,
      0
    );
    SocialCalc.ScrollRelativeBoth(
      SocialCalc.GetCurrentWorkBookControl().workbook.spreadsheet.editor,
      -1,
      0
    );
  }, 1000);
}

export function recalculateWorkbook() {
  const control = SocialCalc.GetCurrentWorkBookControl();
  if (!control?.workbook?.sheetArr || !control.workbook.spreadsheet) {
    return;
  }

  const currentSheetId = control.currentSheetButton
    ? control.currentSheetButton.id
    : null;
  ensureAllSheetsInCache(control);
  const sheetIds = Object.keys(control.workbook.sheetArr).sort((a, b) => {
    const na = parseInt(a.replace("sheet", ""), 10) || 0;
    const nb = parseInt(b.replace("sheet", ""), 10) || 0;
    return na - nb;
  });

  sheetIds.forEach((sheetId) => {
    const sheet = control.workbook.sheetArr[sheetId]?.sheet;
    if (!sheet) return;
    ensureSheetStatusCallback(control, sheet);
    if (!sheet.attribs) sheet.attribs = {};
    sheet.attribs.needsrecalc = "yes";
    sheet.recalconce = true;
    runRecalcSynchronously(sheet);
  });

  const editor = control.workbook.spreadsheet.editor;
  if (currentSheetId) {
    SocialCalc.WorkBookControlActivateSheet(currentSheetId);
    const sheet = control.workbook.sheetArr[currentSheetId]?.sheet;
    if (sheet && editor?.context?.sheetobj === sheet) {
      refreshCheckbookBalanceCells(editor, sheet);
      editor.ScheduleRender();
    }
  } else if (sheetIds.length > 0) {
    SocialCalc.WorkBookControlActivateSheet(sheetIds[0]);
  }
}

export function getSpreadsheetContent() {
  return SocialCalc.WorkBookControlSaveSheet();
}

export function getCurrentHTMLContent() {
  var control = SocialCalc.GetCurrentWorkBookControl();
  return control.workbook.spreadsheet.CreateSheetHTML();
}

export function getAllHTMLContent(sheetdata) {
  var appsheets = {};
  // var control = SocialCalc.GetCurrentWorkBookControl();

  for (var i = 1; i <= sheetdata.numsheets; i++) {
    var key = "sheet" + i;
    appsheets[key] = key;
  }

  return SocialCalc.WorkbookControlCreateSheetHTML(appsheets);
}

export function getCurrentSheet() {
  return SocialCalc.GetCurrentWorkBookControl().currentSheetButton.id;
}

export function getAllSheetsData() {
  var control = SocialCalc.GetCurrentWorkBookControl();
  if (!control || !control.workbook || !control.sheetButtonArr) {
    return [];
  }

  var sheetsData = [];
  var currentSheetId = control.currentSheetButton
    ? control.currentSheetButton.id
    : null;

  // Get all sheet names
  for (var sheetId in control.sheetButtonArr) {
    // Temporarily switch to each sheet to get its HTML content
    SocialCalc.WorkBookControlActivateSheet(sheetId);

    var htmlContent = control.workbook.spreadsheet.CreateSheetHTML();

    sheetsData.push({
      id: sheetId,
      name: sheetId.replace("sheet", "Sheet "), // Convert 'sheet1' to 'Sheet 1'
      htmlContent: htmlContent,
    });
  }

  // Switch back to the original sheet if it existed
  if (currentSheetId) {
    SocialCalc.WorkBookControlActivateSheet(currentSheetId);
  }

  return sheetsData;
}

export function getWorkbookInfo() {
  var control = SocialCalc.GetCurrentWorkBookControl();
  if (!control || !control.sheetButtonArr) {
    return { numsheets: 0, sheets: [] };
  }

  var sheets = [];
  for (var sheetId in control.sheetButtonArr) {
    sheets.push(sheetId);
  }

  return {
    numsheets: sheets.length,
    sheets: sheets,
  };
}
