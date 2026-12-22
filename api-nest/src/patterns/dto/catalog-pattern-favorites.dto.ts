import { ApiProperty } from "@nestjs/swagger";

export class CatalogPatternFavoritesDto {
  @ApiProperty({
    description: "How many users favourited each pattern, by catalog name.",
    type: "object",
    additionalProperties: { type: "integer" },
    example: { glider: 3 },
  })
  counts: Record<string, number>;

  /** The signed-in user's favourites, by name; empty for a guest. */
  favorites: string[];
}

export class CatalogPatternFavoriteDto {
  /** @example "glider" */
  patternName: string;

  /** @example 3 */
  favoriteCount: number;

  isFavorite: boolean;
}
