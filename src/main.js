import Phaser from 'phaser';
import './style.css';

const BOARD_COLUMNS = 10;
const BOARD_ROWS = 8;
const boardArtwork = '/assets/board.jpg';
const pieceArtwork = {
  king: '/assets/blue-king.png',
  queen: '/assets/queen.png',
  rook: '/assets/rook.png',
  knight: '/assets/knight.png',
  pawn: '/assets/pawn.png'
};

const initialPieces = [
  { id: 'blue-king', type: 'king', team: 'blue', x: 1, y: 7 },
  { id: 'blue-queen', type: 'queen', team: 'blue', x: 2, y: 7 },
  { id: 'blue-rook', type: 'rook', team: 'blue', x: 0, y: 7 },
  { id: 'blue-knight', type: 'knight', team: 'blue', x: 3, y: 7 },
  { id: 'blue-pawn-a', type: 'pawn', team: 'blue', x: 1, y: 6 },
  { id: 'blue-pawn-b', type: 'pawn', team: 'blue', x: 2, y: 6 },
  { id: 'red-king', type: 'king', team: 'red', x: 8, y: 0 },
  { id: 'red-queen', type: 'queen', team: 'red', x: 7, y: 0 },
  { id: 'red-rook', type: 'rook', team: 'red', x: 9, y: 0 },
  { id: 'red-knight', type: 'knight', team: 'red', x: 6, y: 0 },
  { id: 'red-pawn-a', type: 'pawn', team: 'red', x: 7, y: 1 },
  { id: 'red-pawn-b', type: 'pawn', team: 'red', x: 8, y: 1 }
];

let pieces = structuredClone(initialPieces);
let selected = null;
let mana = 10;
let turn = 1;
let scene;

const ui = {
  status: document.querySelector('#status'),
  mana: document.querySelector('#mana'),
  turn: document.querySelector('#turn')
};

const inside = (x, y) => x >= 0 && x < BOARD_COLUMNS && y >= 0 && y < BOARD_ROWS;
const at = (x, y) => pieces.find((piece) => piece.x === x && piece.y === y);

function lineMoves(piece) {
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const result = [];
  for (const [dx, dy] of directions) {
    for (let distance = 1; distance < BOARD_COLUMNS; distance += 1) {
      const x = piece.x + dx * distance;
      const y = piece.y + dy * distance;
      if (!inside(x, y)) break;
      const occupant = at(x, y);
      if (occupant) {
        if (occupant.team !== piece.team) result.push([x, y]);
        break;
      }
      result.push([x, y]);
    }
  }
  return result;
}

function legalMoves(piece) {
  let result = [];
  if (piece.type === 'king') {
    result = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [piece.x + dx, piece.y + dy]));
  } else if (piece.type === 'queen') {
    result = lineMoves(piece);
  } else if (piece.type === 'rook') {
    result = lineMoves(piece).filter(([x, y]) => x === piece.x || y === piece.y);
  } else if (piece.type === 'knight') {
    result = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
      .map(([dx, dy]) => [piece.x + dx, piece.y + dy]);
  } else if (piece.type === 'pawn') {
    const direction = piece.team === 'blue' ? -1 : 1;
    const next = [piece.x, piece.y + direction];
    result = [next];
    if (!at(...next) && !at(piece.x, piece.y + direction * 2)
      && ((piece.team === 'blue' && piece.y === 6) || (piece.team === 'red' && piece.y === 1))) {
      result.push([piece.x, piece.y + direction * 2]);
    }
    result.push(...[piece.x - 1, piece.x + 1]
      .map((x) => [x, piece.y + direction])
      .filter(([x, y]) => inside(x, y) && at(x, y)?.team !== piece.team && at(x, y)));
  }
  return result.filter(([x, y]) => inside(x, y) && (!at(x, y) || at(x, y).team !== piece.team));
}

function setStatus(message) {
  ui.status.textContent = message;
}

class BoardScene extends Phaser.Scene {
  constructor() {
    super('BoardScene');
  }

  preload() {
    this.load.image('board', boardArtwork);
    Object.entries(pieceArtwork).forEach(([type, path]) => this.load.image(type, path));
  }

  create() {
    scene = this;
    this.board = this.add.image(0, 0, 'board').setOrigin(0);
    this.board.setDepth(0);
    this.hotspots = this.add.group();
    this.pieceSprites = this.add.group();
    this.highlightLayer = this.add.graphics().setDepth(2);
    this.layoutBoard();
    this.input.on('pointerdown', (pointer) => this.handleBoardClick(pointer));
    window.addEventListener('resize', () => this.layoutBoard());
    this.drawPieces();
  }

  layoutBoard() {
    const width = Math.min(window.innerWidth - 32, 980);
    const height = width * BOARD_ROWS / BOARD_COLUMNS;
    this.scale.resize(width, height);
    this.board.setDisplaySize(width, height);
    this.cellWidth = width / BOARD_COLUMNS;
    this.cellHeight = height / BOARD_ROWS;
    this.drawPieces();
    this.drawHighlights();
  }

  drawPieces() {
    this.pieceSprites.clear(true, true);
    pieces.forEach((piece) => {
      const sprite = this.add.image(
        (piece.x + 0.5) * this.cellWidth,
        (piece.y + 0.5) * this.cellHeight,
        piece.type
      ).setDepth(3).setInteractive({ useHandCursor: true });
      sprite.setDisplaySize(this.cellWidth * 0.78, this.cellHeight * 0.78);
      sprite.setTint(piece.team === 'blue' ? 0xb9e3ff : 0xffc0b9);
      sprite.on('pointerdown', (pointer) => {
        pointer.event.stopPropagation();
        this.selectPiece(piece);
      });
      this.pieceSprites.add(sprite);
    });
  }

  drawHighlights() {
    this.highlightLayer.clear();
    if (!selected) return;
    this.highlightLayer.lineStyle(3, 0xf4cd64, 0.9);
    this.highlightLayer.strokeRect(selected.x * this.cellWidth, selected.y * this.cellHeight, this.cellWidth, this.cellHeight);
    legalMoves(selected).forEach(([x, y]) => {
      const occupant = at(x, y);
      this.highlightLayer.fillStyle(occupant ? 0xff6e68 : 0xf4cd64, occupant ? 0.24 : 0.3);
      this.highlightLayer.fillCircle((x + 0.5) * this.cellWidth, (y + 0.5) * this.cellHeight, Math.min(this.cellWidth, this.cellHeight) * 0.12);
      this.highlightLayer.lineStyle(2, occupant ? 0xff6e68 : 0xf4cd64, 0.65);
      this.highlightLayer.strokeRect(x * this.cellWidth + 3, y * this.cellHeight + 3, this.cellWidth - 6, this.cellHeight - 6);
    });
  }

  selectPiece(piece) {
    if (piece.team !== 'blue') {
      setStatus('Select one of your blue pieces.');
      return;
    }
    selected = piece;
    setStatus(`${piece.type.toUpperCase()} selected. Choose a highlighted tile.`);
    this.drawHighlights();
  }

  handleBoardClick(pointer) {
    if (!selected) return;
    const x = Math.floor(pointer.x / this.cellWidth);
    const y = Math.floor(pointer.y / this.cellHeight);
    if (at(x, y)?.team === 'blue') {
      this.selectPiece(at(x, y));
      return;
    }
    if (!legalMoves(selected).some(([moveX, moveY]) => moveX === x && moveY === y)) {
      setStatus('That tile is not reachable by this piece.');
      return;
    }
    const captured = at(x, y);
    pieces = pieces.filter((piece) => piece !== captured);
    selected.x = x;
    selected.y = y;
    selected = null;
    mana = Math.max(0, mana - 1);
    ui.mana.textContent = `${mana} / 10`;
    setStatus(captured ? 'Enemy piece captured.' : 'Move completed.');
    this.drawPieces();
    this.drawHighlights();
  }
}

const config = {
  type: Phaser.AUTO,
  parent: 'phaser-game',
  backgroundColor: '#111521',
  scene: BoardScene,
  scale: { mode: Phaser.Scale.NONE, width: 980, height: 784 }
};

new Phaser.Game(config);

document.querySelector('#reset').addEventListener('click', () => {
  pieces = structuredClone(initialPieces);
  selected = null;
  mana = 10;
  turn = 1;
  ui.mana.textContent = '10 / 10';
  ui.turn.textContent = '1';
  setStatus('Select a blue piece to see its movement.');
  scene?.drawPieces();
  scene?.drawHighlights();
});
