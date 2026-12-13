import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
  ) {}

  // POST answers 201 Created by default
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, accessToken, refreshToken } =
      await this.authService.login(dto);

    this.setTokenCookie(res, 'access_token', accessToken);
    this.setTokenCookie(res, 'refresh_token', refreshToken);

    // The tokens only travel in the cookies, never in the body
    return { user };
  }

  // HttpOnly: JavaScript can not read it (XSS). Secure: HTTPS only.
  // SameSite=Strict: not sent from other sites (CSRF).
  // The cookie expires at the same moment as the JWT inside it.
  private setTokenCookie(res: Response, name: string, token: string): void {
    const { exp } = this.jwtService.decode<{ exp: number }>(token);
    res.cookie(name, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      expires: new Date(exp * 1000),
    });
  }
}
