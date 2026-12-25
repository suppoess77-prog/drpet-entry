// Each export is generated on the device from the same ordered, room-scoped fields.
const encoder = new TextEncoder();
const workbookType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const sheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRelations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelations = 'http://schemas.openxmlformats.org/package/2006/relationships';
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

function fieldText(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n')
    .replace(/[^\u0009\u000A\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '\uFFFD');
}

function xmlText(value) {
  return fieldText(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function plainText(sections) {
  const blocks = sections.map(({title, rows}) => [
    '[' + fieldText(title) + ']',
    ...rows.map(([label, value]) => fieldText(label) + ': ' + fieldText(value))
  ].join('\n'));
  return new Blob(['\uFEFF', (blocks.join('\n\n') + '\n').replace(/\n/g, '\r\n')], {
    type: 'text/plain;charset=utf-8'
  });
}

// Inline strings keep phone numbers and anything beginning with "=" as literal text.
function cell(ref, style, value) {
  return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' +
    xmlText(value) + '</t></is></c>';
}

function worksheet(sections) {
  const rows = [];
  for (const {title, rows: fields} of sections) {
    const heading = rows.length + 1;
    rows.push('<row r="' + heading + '">' + cell('A' + heading, 1, title) + cell('B' + heading, 1, '') + '</row>');
    for (const [label, value] of fields) {
      const row = rows.length + 1;
      rows.push('<row r="' + row + '">' + cell('A' + row, 2, label) + cell('B' + row, 3, value) + '</row>');
    }
  }
  return '<worksheet xmlns="' + sheetNamespace + '"><cols>' +
    '<col min="1" max="1" width="27" customWidth="1"/><col min="2" max="2" width="71" customWidth="1"/>' +
    '</cols><sheetData>' + rows.join('') + '</sheetData></worksheet>';
}

function styles() {
  return '<styleSheet xmlns="' + sheetNamespace + '">' +
    '<fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font>' +
    '<font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE3F1EA"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

// Small XLSX packages can use ZIP's standard STORE method without a compression dependency.
function workbookArchive(files) {
  const contents = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, xml] of files) {
    const name = encoder.encode(path);
    const bytes = encoder.encode(xmlHeader + xml);
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // Local file header
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // DOS date 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    contents.push(local.buffer, name, bytes);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); // Central directory file header
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(14, 33, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    directory.push(entry.buffer, name);
    directorySize += entry.byteLength + name.length;
    offset += local.byteLength + name.length + bytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); // End of central directory
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...contents, ...directory, end.buffer], {type: workbookType});
}

function spreadsheetFromXml(sheetXml,sheetName) {
  const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const types = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="' + contentType + 'sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + contentType + 'worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="' + contentType + 'styles+xml"/></Types>';
  const relations = '<Relationships xmlns="' + packageRelations + '">';
  const workbook = '<workbook xmlns="' + sheetNamespace + '" xmlns:r="' + officeRelations + '">' +
    '<sheets><sheet name="' + xmlText(sheetName) + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
  return workbookArchive([
    ['[Content_Types].xml', types],
    ['_rels/.rels', relations + '<Relationship Id="rId1" Type="' + officeRelations +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', workbook],
    ['xl/_rels/workbook.xml.rels', relations + '<Relationship Id="rId1" Type="' + officeRelations +
      '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + officeRelations +
      '/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', styles()],
    ['xl/worksheets/sheet1.xml', sheetXml]
  ]);
}

export function bookingExportBlob(format, sections) {
  if (format === 'txt') return plainText(sections);
  if (format === 'xlsx') return spreadsheetFromXml(worksheet(sections),'예약 정보');
  throw new Error('지원하지 않는 저장 형식입니다.');
}

export function memberRosterWorkbook(header,records) {
  if (!Array.isArray(header) || header.length<1 || header.length>26 || !Array.isArray(records) || records.length>20000 ||
      records.some(row=>!Array.isArray(row)||row.length!==header.length)) throw Error('엑셀 열 형식이 올바르지 않습니다.');
  const rows=[header,...records].map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>cell(String.fromCharCode(65+j)+(i+1),i===0?1:0,value)).join('')+'</row>');
  return spreadsheetFromXml('<worksheet xmlns="'+sheetNamespace+'"><sheetData>'+rows.join('')+'</sheetData></worksheet>','회원 명단');
}
