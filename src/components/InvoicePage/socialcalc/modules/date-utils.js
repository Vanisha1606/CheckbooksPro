const SocialCalc = new Proxy(
  {},
  {
    get: (target, prop) => {
      const sc =
        typeof window !== "undefined" && window.SocialCalc
          ? window.SocialCalc
          : typeof global !== "undefined" && global.SocialCalc
            ? global.SocialCalc
            : null;
      if (sc) {
        const val = sc[prop];
        if (typeof val === "function") {
          return val.bind(sc);
        }
        return val;
      }
      return undefined;
    },
  }
);

function stripHtml(html) {
  if (!html || html === "&nbsp;") return "";
  if (typeof document !== "undefined") {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || "").trim();
  }
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, "").trim();
}

function getCellNontextValueFormat(sheetobj, cell) {
  if (!cell || !sheetobj) return "";
  let vf = cell.nontextvalueformat;
  if (vf == null || vf === "") {
    vf = sheetobj.attribs.defaultnontextvalueformat;
  }
  return sheetobj.valueformats[vf - 0] || "";
}

export function isDateFormattedCell(sheetobj, coord) {
  const cell = sheetobj.cells[coord];
  if (!cell) return false;

  if (cell.datatype === "f") return false;

  if (cell.valuetype && cell.valuetype.charAt(0) === "n") {
    const subtype = cell.valuetype.charAt(1);
    if (subtype === "d" || subtype === "t") return true;
  }

  const fmt = getCellNontextValueFormat(sheetobj, cell);
  if (!fmt || fmt === "hidden" || fmt.indexOf("#") === 0) return false;
  return /(?:^|[^#0\\])y{1,4}|d{1,4}|m{1,4}|h{1,2}|s{1,2}/i.test(fmt);
}

function parseDateInputValue(val) {
  if (!SocialCalc.DetermineValueType) return null;

  let parsed = SocialCalc.DetermineValueType(val);
  if (parsed.type === "nd" || parsed.type === "nt") {
    return parsed.value;
  }

  const shortYearMatch = val.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (shortYearMatch) {
    const year = 2000 + parseInt(shortYearMatch[3], 10);
    const expanded = `${shortYearMatch[1]}/${shortYearMatch[2]}/${year}`;
    parsed = SocialCalc.DetermineValueType(expanded);
    if (parsed.type === "nd" || parsed.type === "nt") {
      return parsed.value;
    }
  }

  return null;
}

export function isFormulaCell(cell) {
  return !!(cell && cell.datatype === "f");
}

export function getCellDisplayValue(sheetobj, coord) {
  const cell = sheetobj.cells[coord];
  if (!cell) return "";

  const display = SocialCalc.FormatValueForDisplay(
    sheetobj,
    cell.datavalue,
    coord
  );
  return stripHtml(display);
}

export function getCellEditDisplayValue(sheetobj, coord) {
  const cell = sheetobj.cells[coord];
  if (!cell) return "";

  if (isFormulaCell(cell)) {
    return getCellDisplayValue(sheetobj, coord);
  }

  if (cell.datatype === "t" || cell.datatype === "c") {
    let text = SocialCalc.GetCellContents(sheetobj, coord);
    if (text.charAt(0) === "'") text = text.substring(1);
    return text;
  }

  if (cell.datatype === "v" && isDateFormattedCell(sheetobj, coord)) {
    const display = SocialCalc.FormatValueForDisplay(
      sheetobj,
      cell.datavalue,
      coord
    );
    return stripHtml(display);
  }

  return SocialCalc.GetCellContents(sheetobj, coord);
}

/**
 * Build a SocialCalc set command using the same rules as EditorSaveEdit.
 */
export function buildCellSetCommand(coord, userInput, sheetobj) {
  if (userInput === null || userInput === undefined) return "";

  let value = userInput.toString();
  const cell = sheetobj?.cells?.[coord];

  if (value.trim() === "") {
    return `set ${coord} empty`;
  }

  if (cell && cell.datatype === "v" && isDateFormattedCell(sheetobj, coord)) {
    const dateSerial = parseDateInputValue(value.trim());
    if (typeof dateSerial === "number") {
      return `set ${coord} value n ${dateSerial}`;
    }
  }

  if (cell?.datatype === "f" && value.charAt(0) !== "=" && value.indexOf("\n") === -1) {
    value = "=" + value;
  }

  const fch = value.charAt(0);
  let type;
  let cmdValue = value;

  if (fch === "=" && value.indexOf("\n") === -1) {
    type = "formula";
    cmdValue = value.substring(1);
  } else if (fch === "'") {
    type = "text t";
    cmdValue = value.substring(1);
  } else if (SocialCalc.DetermineValueType) {
    const valueinfo = SocialCalc.DetermineValueType(value);
    if (valueinfo.type === "n") {
      type = "value n";
      cmdValue = valueinfo.value;
    } else if (valueinfo.type.charAt(0) === "t") {
      type = "text " + valueinfo.type;
      cmdValue = valueinfo.value;
    } else if (valueinfo.type === "") {
      type = "text t";
    } else {
      type = "constant " + valueinfo.type + " " + valueinfo.value;
      cmdValue = value;
    }
  } else {
    type = "text t";
  }

  if (type.charAt(0) === "t" && SocialCalc.encodeForSave) {
    cmdValue = SocialCalc.encodeForSave(cmdValue);
  }

  return `set ${coord} ${type} ${cmdValue}`;
}

// Backward-compatible alias
export function buildCellValueCommand(coord, parsedValue, sheetobj, rawInput) {
  if (rawInput !== undefined && sheetobj) {
    return buildCellSetCommand(coord, rawInput, sheetobj);
  }
  if (typeof parsedValue === "number") {
    return `set ${coord} value n ${parsedValue}`;
  }
  if (parsedValue === null || parsedValue === undefined || parsedValue === "") {
    return parsedValue === "" ? `set ${coord} empty` : "";
  }
  let strVal = parsedValue.toString();
  if (SocialCalc.encodeForSave) {
    strVal = SocialCalc.encodeForSave(strVal);
  }
  return `set ${coord} text t ${strVal}`;
}

export function parseCellEditValue(sheetobj, coord, userInput) {
  return userInput;
}
