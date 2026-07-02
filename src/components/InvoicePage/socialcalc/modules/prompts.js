// User prompt and input functions
import { showFormattingButtons } from "./utils.js";
import {
  getCellEditDisplayValue,
  buildCellSetCommand,
  isFormulaCell,
} from "./date-utils.js";
import { recalculateCheckbookAfterEdit } from "./sheets.js";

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

export function mustshowprompt(coord) {
  var control = SocialCalc.GetCurrentWorkBookControl();
  var editor = control.workbook.spreadsheet.editor;
  var cellname = editor.workingvalues.currentsheet + "!" + editor.ecell.coord;
  var constraint = SocialCalc.EditableCells.constraints[cellname];
  if (constraint) {
  }
  // for phone apps always show prompt
  return true;
}

export function getinputtype(coord) {
  var control = SocialCalc.GetCurrentWorkBookControl();
  var editor = control.workbook.spreadsheet.editor;
  var cellname = editor.workingvalues.currentsheet + "!" + editor.ecell.coord;
  var constraint = SocialCalc.EditableCells.constraints[cellname];
  if (constraint) {
  }
  return null;
}

export function prompttype(coord) {
  var control = SocialCalc.GetCurrentWorkBookControl();
  var editor = control.workbook.spreadsheet.editor;
  var cellname = editor.workingvalues.currentsheet + "!" + editor.ecell.coord;
  var constraint = SocialCalc.EditableCells.constraints[cellname];

  if (constraint) {
  }
  return null;
}

export function showprompt(coord) {
  // Use the enhanced prompt with formatting buttons
  return enhancedShowPrompt(coord);
}

export function enhancedShowPrompt(coord) {
  var control = SocialCalc.GetCurrentWorkBookControl();
  var editor = control.workbook.spreadsheet.editor;
  var cellname = editor.workingvalues.currentsheet + "!" + editor.ecell.coord;
  var constraint = SocialCalc.EditableCells.constraints[cellname];
  var highlights = editor.context.highlights;

  var wval = editor.workingvalues;
  if (wval.eccord) {
    wval.ecoord = null;
    console.log("return due to ecoord");
    return;
  }
  wval.ecoord = coord;
  if (!coord) coord = editor.ecell.coord;
  var sheetobj = editor.context.sheetobj;
  var cellObj = sheetobj.cells[coord];

  if (isFormulaCell(cellObj)) {
    return false;
  }

  var text = getCellEditDisplayValue(sheetobj, coord);
  console.log("in enhanced prompt, coord = " + coord + " text=" + text);

  if (
    SocialCalc.Constants.SCNoQuoteInInputBox &&
    text.substring(0, 1) === "'"
  ) {
    text = text.substring(1);
  }

  var cell = SocialCalc.GetEditorCellElement(
    editor,
    editor.ecell.row,
    editor.ecell.col
  );

  var okfn = function (val) {
    if (val === null || val === undefined) return;

    var callbackfn = function () {
      console.log("callback val " + val);

      // Create command to set cell text/value
      var cellRef = editor.ecell.coord;
      var sheetobj = editor.context.sheetobj;
      var cmd = buildCellSetCommand(cellRef, val, sheetobj);
      if (!cmd) return;
      cmd += "\nrecalc\nredisplay";

      if (editor.context && editor.context.sheetobj) {
        // Use ExecuteWorkBookControlCommand if available to handle undo/redo properly
        if (control && control.ExecuteWorkBookControlCommand) {
          var commandObj = {
            cmdtype: "scmd",
            id: control.currentSheetButton ? control.currentSheetButton.id : "sheet1",
            cmdstr: cmd,
            saveundo: true
          };
          control.ExecuteWorkBookControlCommand(commandObj, false);
        } else {
          // Fallback to simpler execution if control is not fully available (unlikely)
          editor.EditorScheduleSheetCommands(cmd, true, false);
        }
        const runBalanceRefresh = () =>
          recalculateCheckbookAfterEdit(control, cellRef);
        setTimeout(runBalanceRefresh, 200);
        setTimeout(runBalanceRefresh, 500);
      }
    };
    // Execute callback synchronously to avoid race conditions with formatting application
    const safeCallbackfn = function () {
      try {
        callbackfn();
      } catch (e) {
        console.error("Error in cell edit callback:", e);
      }
    };
    safeCallbackfn();
  };

  // highlight the cell
  delete highlights[editor.ecell.coord];
  highlights[editor.ecell.coord] = "cursor";
  editor.UpdateCellCSS(cell, editor.ecell.row, editor.ecell.col);

  var celltext = "Enter Value";
  var title = "Input";
  if (constraint) {
  } else {
    console.log("cell text is null");
  }

  var options = { title: title };
  options["message"] = celltext;
  console.log("text is " + text);
  options["textvalue"] = text;

  // Dispatch custom event for React modal to handle
  const cellEditEvent = new CustomEvent('socialcalc:cell-edit-request', {
    detail: {
      coord: coord,
      text: text,
      okfn: okfn,
      // Cleanup function for when modal closes
      cleanup: function () {
        wval.ecoord = null;
        delete highlights[editor.ecell.coord];
        editor.UpdateCellCSS(cell, editor.ecell.row, editor.ecell.col);
      }
    }
  });
  window.dispatchEvent(cellEditEvent);

  return true;
}
