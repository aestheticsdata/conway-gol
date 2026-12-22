export interface ForgeSessionOptions {
  root: ParentNode;
  /** Puts a board on the canvas and plays it. */
  onPlay: (grid: number[][]) => void;
  onSendToDrawing: (grid: number[][]) => void;
}
