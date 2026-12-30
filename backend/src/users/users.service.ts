import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../database/is-unique-violation';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  // Saves a new user. The password must already be hashed (AuthService does it).
  create(data: {
    username: string;
    email: string;
    passwordHash: string;
  }): Promise<User> {
    const user = this.usersRepository.create(data);
    return this.usersRepository.save(user);
  }

  // passwordHash has select: false, so it is asked for explicitly.
  // Only the login needs it.
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email },
      select: { id: true, username: true, email: true, passwordHash: true },
    });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { username } });
  }

  findByIdWithRefreshTokenHash(id: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id },
      select: { id: true, refreshTokenHash: true },
    });
  }

  async setRefreshTokenHash(id: string, hash: string | null): Promise<void> {
    await this.usersRepository.update(id, { refreshTokenHash: hash });
  }

  async setAvatarUrl(id: string, avatarUrl: string): Promise<User> {
    await this.usersRepository.update(id, { avatarUrl });
    return this.usersRepository.findOneByOrFail({ id });
  }

  // undefined leaves a column as it is, null empties it
  async updateProfile(
    user: User,
    changes: {
      displayName?: string | null;
      bio?: string | null;
      email?: string;
    },
    currentPassword?: string | null,
  ): Promise<User> {
    // The email is the login: an open session is not enough to change it
    if (changes.email !== undefined && changes.email !== user.email) {
      await this.checkPassword(user.id, currentPassword);
    }
    try {
      await this.usersRepository.update(user.id, changes);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email already in use');
      }
      throw error;
    }
    return this.usersRepository.findOneByOrFail({ id: user.id });
  }

  private async checkPassword(
    id: string,
    password?: string | null,
  ): Promise<void> {
    const { passwordHash } = await this.usersRepository.findOneOrFail({
      where: { id },
      select: { id: true, passwordHash: true },
    });
    if (!password || !(await bcrypt.compare(password, passwordHash))) {
      // Not 401: the frontend would take it as an expired session
      throw new ForbiddenException('current_password is missing or wrong');
    }
  }
}
