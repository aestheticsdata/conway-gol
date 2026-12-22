import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res } from "@nestjs/common";
import { ApiConflictResponse, ApiTags, ApiUnauthorizedResponse } from "@nestjs/swagger";
import { OPENAPI_TAG } from "../openapi/openApiConstants";
import { assertValidCsrfToken } from "./assert-valid-csrf-token";
import { AuthService } from "./auth.service";
import { AuthUserDto } from "./dto/auth-user.dto";
import { LoginDto } from "./dto/login.dto";
import { PassphraseVerifiedDto } from "./dto/passphrase-verified.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { VerifyPassphraseDto } from "./dto/verify-passphrase.dto";
import { RecoverySession, SessionRoute } from "./route-access.decorators";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "./session.constants";

import type { Request, Response } from "express";
import type { AppSession } from "./session.d";

@ApiTags(OPENAPI_TAG.auth)
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Creates an account and signs it in. */
  @Post("register")
  @HttpCode(201)
  @ApiConflictResponse({ description: "Username already taken" })
  register(@Body() dto: RegisterDto, @Req() req: Request): Promise<AuthUserDto> {
    return this.authService.register(dto, req);
  }

  /** Signs in and sets the session cookie. */
  @Post("login")
  @HttpCode(200)
  @ApiUnauthorizedResponse({ description: "Invalid credentials" })
  login(@Body() dto: LoginDto, @Req() req: Request): Promise<AuthUserDto> {
    return this.authService.login(dto, req);
  }

  /** Ends the session and clears its cookie. */
  @Post("logout")
  @HttpCode(204)
  @SessionRoute()
  async logout(@Req() req: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const session = assertValidCsrfToken(req);
    await this.authService.logout(session);
    response.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(process.env.NODE_ENV === "production"));
  }

  /** The signed-in account, with its CSRF token. */
  @Get("me")
  @SessionRoute()
  me(@Req() req: Request): Promise<AuthUserDto> {
    return this.authService.me(req.session as AppSession);
  }

  /** Changes the username or the preset avatar. */
  @Patch("profile")
  @HttpCode(200)
  @ApiConflictResponse({ description: "Username already taken" })
  @SessionRoute()
  updateProfile(@Body() dto: UpdateProfileDto, @Req() req: Request): Promise<AuthUserDto> {
    const session = assertValidCsrfToken(req);
    return this.authService.updateProfile(dto, session);
  }

  /** First step of a recovery: checks the passphrase and remembers it in the session. */
  @Post("verify-passphrase")
  @HttpCode(200)
  @ApiUnauthorizedResponse({ description: "Invalid username or recovery passphrase" })
  verifyPassphrase(@Body() dto: VerifyPassphraseDto, @Req() req: Request): Promise<PassphraseVerifiedDto> {
    return this.authService.verifyPassphrase(dto, req.session as AppSession);
  }

  /** Second step of a recovery: sets the new password and signs in. */
  @Post("reset-password")
  @HttpCode(200)
  @RecoverySession()
  @ApiUnauthorizedResponse({ description: "No pending recovery session" })
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request): Promise<AuthUserDto> {
    return this.authService.resetPassword(dto, req);
  }
}
