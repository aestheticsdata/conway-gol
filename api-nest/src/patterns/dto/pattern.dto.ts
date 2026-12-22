import { ApiProperty } from "@nestjs/swagger";

/** A pattern as a `.hxf` file holds it. */
export class PatternDto {
  /**
   * Metadata lines: name, author, link.
   * @example ["Name: Glider", "https://conwaylife.com/wiki/Glider"]
   */
  comments: string[];

  @ApiProperty({
    description: "The rows of the grid: 1 is a live cell, 0 a dead one.",
    type: "array",
    items: { type: "array", items: { type: "integer", enum: [0, 1] } },
    example: [
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 1],
    ],
  })
  automata: number[][];
}
