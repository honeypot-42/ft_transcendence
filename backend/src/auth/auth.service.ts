import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { QueryFailedError } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

// Asked in #22: 2^12 rounds, about 0.25 s per hash
const BCRYPT_SALT_ROUNDS = 12;
// PostgreSQL error code when a UNIQUE column gets a repeated value
const UNIQUE_VIOLATION = '23505';
// Compared when the email does not exist, so both cases take the same time
const DUMMY_HASH =
  '$2b$12$s54MeJeKLD6gCJE27jaDkuqzSFjIhlaDBhOVqF189aipLhPrqQIKG';

export type TokenPayload = { sub: string; type: 'access' | 'refresh' };

// SHA-256, not bcrypt: bcrypt ignores everything after 72 bytes
const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{
    id: string;
    username: string;
    email: string;
    created_at: Date;
  }> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    try {
      const user = await this.usersService.create({
        username: dto.username,
        email: dto.email,
        passwordHash,
      });
      // Only these fields: passwordHash must never leave the server
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        created_at: user.createdAt,
      };
    } catch (error) {
      // The UNIQUE constraint decides, even if two requests arrive at once
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw new ConflictException('Username or email already in use');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<{
    user: { id: string; username: string; email: string };
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    // bcrypt runs even if the user does not exist: same time, no hint
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    if (!user || !passwordMatches) {
      // Same message for both cases: it never says which one failed
      throw new UnauthorizedException('Invalid credentials');
    }

    return {
      user: { id: user.id, username: user.username, email: user.email },
      ...(await this.issueTokens(user.id)),
    };
  }

  async refresh(
    refreshToken: string | undefined,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    if (!refreshToken) {
      throw new UnauthorizedException();
    }
    const payload = await this.verifyRefreshToken(refreshToken);
    const user = await this.usersService.findByIdWithRefreshTokenHash(
      payload.sub,
    );
    if (user?.refreshTokenHash !== hashToken(refreshToken)) {
      throw new UnauthorizedException();
    }
    return this.issueTokens(user.id);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }
    const payload = await this.verifyRefreshToken(refreshToken).catch(
      () => null,
    );
    if (!payload) {
      return;
    }
    const user = await this.usersService.findByIdWithRefreshTokenHash(
      payload.sub,
    );
    if (user?.refreshTokenHash === hashToken(refreshToken)) {
      await this.usersService.setRefreshTokenHash(user.id, null);
    }
  }

  // For the WebSocket handshake, which has no Passport. It also returns when
  // the token expires, so the socket can be closed at that same moment.
  async verifyAccessToken(
    token: string,
  ): Promise<{ user: User; expiresAt: Date }> {
    const payload = await this.jwtService
      .verifyAsync<TokenPayload & { exp: number }>(token)
      .catch(() => {
        throw new UnauthorizedException();
      });
    const user = await this.validateAccessPayload(payload);
    // exp is in seconds since the epoch (JWT standard), Date wants ms
    return { user, expiresAt: new Date(payload.exp * 1000) };
  }

  async validateAccessPayload(payload: TokenPayload): Promise<User> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException();
    }
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }

  private async verifyRefreshToken(token: string): Promise<TokenPayload> {
    const payload = await this.jwtService
      .verifyAsync<TokenPayload>(token)
      .catch(() => {
        throw new UnauthorizedException();
      });
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException();
    }
    return payload;
  }

  private async issueTokens(
    userId: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessToken = await this.signToken(userId, 'access');
    const refreshToken = await this.signToken(userId, 'refresh');
    await this.usersService.setRefreshTokenHash(
      userId,
      hashToken(refreshToken),
    );
    return { accessToken, refreshToken };
  }

  // sub = user id. type tells both tokens apart, so a refresh token can
  // never be used as an access token (checked in #62)
  private signToken(
    userId: string,
    type: 'access' | 'refresh',
  ): Promise<string> {
    const expiresIn = this.config.getOrThrow<JwtSignOptions['expiresIn']>(
      type === 'access' ? 'jwt.accessExpiresIn' : 'jwt.refreshExpiresIn',
    );
    return this.jwtService.signAsync(
      { sub: userId, type, jti: randomUUID() },
      { expiresIn },
    );
  }
}
