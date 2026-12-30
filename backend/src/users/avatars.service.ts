import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { appConfig } from '../config/configuration';
import { User } from './entities/user.entity';
import { imageExtension } from './image-extension';
import { UsersService } from './users.service';

const MAX_SIZE = 2 * 1024 * 1024;
const AVATARS_PATH = '/api/v1/avatars/';

@Injectable()
export class AvatarsService {
  constructor(
    private readonly usersService: UsersService,
    @Inject(appConfig.KEY)
    private readonly config: ConfigType<typeof appConfig>,
  ) {}

  async replace(user: User, file: Buffer): Promise<User> {
    if (file.length > MAX_SIZE) {
      throw new BadRequestException('The avatar can not be over 2 MB');
    }
    const extension = imageExtension(file);
    if (!extension) {
      throw new BadRequestException('The avatar must be a PNG, JPEG or WebP');
    }

    const name = `${randomUUID()}.${extension}`;
    await writeFile(this.pathOf(name), file);
    const updated = await this.usersService.setAvatarUrl(
      user.id,
      AVATARS_PATH + name,
    );
    if (user.avatarUrl) {
      await rm(this.pathOf(basename(user.avatarUrl)), { force: true });
    }
    return updated;
  }

  private pathOf(name: string): string {
    return join(this.config.avatarsDir, name);
  }
}
