import { assertValidCsrfToken } from "@app/auth/assert-valid-csrf-token";
import { OptionalSession, SessionRoute } from "@app/auth/route-access.decorators";
import { OPENAPI_TAG } from "@app/openapi/openApiConstants";
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req, Res } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from "@nestjs/swagger";
import { CatalogPatternFavoritesService } from "@patterns/catalog-pattern-favorites.service";
import { CatalogPatternFavoriteDto, CatalogPatternFavoritesDto } from "@patterns/dto/catalog-pattern-favorites.dto";
import { CatalogPatternNameParamDto } from "@patterns/dto/catalog-pattern-name-param.dto";
import { PatternDto } from "@patterns/dto/pattern.dto";
import { PatternBatchBodyDto } from "@patterns/dto/pattern-batch-body.dto";
import { PatternSavedDto } from "@patterns/dto/pattern-saved.dto";
import { PatternsService } from "@patterns/patterns.service";

import type { Request, Response } from "express";

@ApiTags(OPENAPI_TAG.patterns)
@ApiExtraModels(PatternDto)
@Controller()
export class PatternsController {
  constructor(
    private readonly patternsService: PatternsService,
    private readonly catalogPatternFavoritesService: CatalogPatternFavoritesService,
  ) {}

  /** The names of the catalog's patterns, or the signed-in user's own with `subdir=user-custom`. */
  @Get("list")
  @OptionalSession()
  @ApiQuery({ name: "subdir", required: false, description: "A catalog folder, or `user-custom`", type: String })
  @ApiBadRequestResponse({ description: "A subdir outside the catalog" })
  @ApiUnauthorizedResponse({ description: "`user-custom` without a session" })
  @ApiNotFoundResponse({ description: "No such catalog folder" })
  list(@Query("subdir") subdir: string | undefined, @Req() req: Request): Promise<string[]> {
    return this.patternsService.list(subdir, req.session);
  }

  /** Up to 48 catalog patterns by lowercase name, in one request (the Zoo's thumbnails); unknown names are left out. */
  @Post("pattern/batch")
  @HttpCode(200)
  @ApiOkResponse({ schema: { type: "object", additionalProperties: { $ref: getSchemaPath(PatternDto) } } })
  getPatternBatch(@Body() body: PatternBatchBodyDto): Promise<Record<string, PatternDto>> {
    return this.patternsService.getCatalogPatternsBatch(body.names);
  }

  /** One pattern as its `.hxf` text: a catalog name, or the signed-in user's own as `<name>-custom`. */
  @Get("pattern/:name")
  @Get("critter/:name")
  @OptionalSession()
  @ApiOkResponse({
    description: "The `.hxf` document: JSON, served as text",
    content: { "text/plain": { schema: { $ref: getSchemaPath(PatternDto) } } },
  })
  @ApiUnauthorizedResponse({ description: "A `-custom` name without a session" })
  @ApiNotFoundResponse({ description: "No such pattern" })
  async getPattern(
    @Param("name") name: string,
    @Req() req: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const content = await this.patternsService.getPatternContent(name, req.session);
    response.type("text/plain; charset=utf-8");
    return content;
  }

  /** The names of the signed-in user's own patterns. */
  @Get("usercustom")
  @SessionRoute()
  listUserCustomPatterns(@Req() req: Request): Promise<string[]> {
    return this.patternsService.listCustomPatterns(req.session);
  }

  /** Every pattern's favourite count, and the signed-in user's favourites. */
  @Get("catalog-pattern-favorites")
  @OptionalSession()
  getCatalogPatternFavorites(@Req() req: Request): Promise<CatalogPatternFavoritesDto> {
    return this.catalogPatternFavoritesService.getSnapshot(req.session);
  }

  /** Adds a catalog pattern to the user's favourites. */
  @Put("catalog-pattern-favorites/:name")
  @SessionRoute()
  @ApiNotFoundResponse({ description: "No such catalog pattern" })
  favoriteCatalogPattern(
    @Param() params: CatalogPatternNameParamDto,
    @Req() req: Request,
  ): Promise<CatalogPatternFavoriteDto> {
    const session = assertValidCsrfToken(req);
    return this.catalogPatternFavoritesService.favorite(params.name, session);
  }

  /** Removes a catalog pattern from the user's favourites. */
  @Delete("catalog-pattern-favorites/:name")
  @SessionRoute()
  @ApiNotFoundResponse({ description: "No such catalog pattern" })
  unfavoriteCatalogPattern(
    @Param() params: CatalogPatternNameParamDto,
    @Req() req: Request,
  ): Promise<CatalogPatternFavoriteDto> {
    const session = assertValidCsrfToken(req);
    return this.catalogPatternFavoritesService.unfavorite(params.name, session);
  }

  /** Saves a pattern of the user's own (a `.hxf` body), or replaces the one of that name. */
  @Post("usercustom/:filename")
  @SessionRoute()
  @ApiBody({ type: PatternDto })
  @ApiBadRequestResponse({ description: "Not a `.hxf` document" })
  @ApiConflictResponse({ description: "The name belongs to a deleted pattern" })
  saveUserCustomPattern(
    @Param("filename") filename: string,
    @Body() body: unknown,
    @Req() req: Request,
  ): Promise<PatternSavedDto> {
    const session = assertValidCsrfToken(req);
    return this.patternsService.saveCustomPattern(filename, body, session);
  }
}
