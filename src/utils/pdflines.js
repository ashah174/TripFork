// A PDF only says where each piece of text sits on the page. This puts the
// pieces back into lines, split into cells wherever there's a wide gap (table
// columns, or a time beside an activity).

const BULLET_ONLY = /^(?:[•●○◦▪▫■□‣⁃∙·*➢►▶✓✔☐❖–—-]|o|\d{1,2}[.)])$/;

export function linesFromItems(items, page) {
  const pieces = items
    .filter((item) => item.str?.trim())
    .map((item) => ({
      text: item.str,
      x: item.transform[4],
      y: item.transform[5],
      right: item.transform[4] + item.width,
      size: Math.hypot(item.transform[2], item.transform[3]) || item.height || 10,
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows = [];
  pieces.forEach((piece) => {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.y - piece.y) < Math.min(row.size, piece.size) * 0.45) {
      row.pieces.push(piece);
      row.size = Math.max(row.size, piece.size);
    } else {
      rows.push({ y: piece.y, size: piece.size, pieces: [piece] });
    }
  });

  return rows.map((row, index) => {
    const cells = [];
    row.pieces
      .sort((a, b) => a.x - b.x)
      .forEach((piece) => {
        const cell = cells[cells.length - 1];
        const gap = cell ? piece.x - cell.right : 0;
        if (cell && (gap < row.size * 0.55 || BULLET_ONLY.test(cell.text.trim()))) {
          const spaced = gap > row.size * 0.12 && !/\s$/.test(cell.text) && !/^\s/.test(piece.text);
          cell.text += (spaced ? " " : "") + piece.text;
          cell.right = Math.max(cell.right, piece.right);
        } else {
          cells.push({ x: piece.x, right: piece.right, text: piece.text });
        }
      });
    cells.forEach((cell) => {
      cell.text = cell.text.normalize("NFKC").replace(/\s+/g, " ").trim();
    });

    return {
      page,
      x: cells[0].x,
      right: cells[cells.length - 1].right,
      size: row.size,
      gap: index ? rows[index - 1].y - row.y : Infinity,
      cells,
    };
  });
}
