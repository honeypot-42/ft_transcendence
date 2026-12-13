import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { QueryFailedError } from 'typeorm';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';

// Asked in #22: 2^12 rounds, about 0.25 s per hash
const BCRYPT_SALT_ROUNDS = 12;
// PostgreSQL error code when a UNIQUE column gets a repeated value
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  constructor(private readonly usersService: UsersService) {}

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
}
