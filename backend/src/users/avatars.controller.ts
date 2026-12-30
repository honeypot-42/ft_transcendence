import { Controller, Get, Inject, Param, Res } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Response } from 'express';
import { Public } from '../auth/decorators/public.decorator';
import { appConfig } from '../config/configuration';

@Controller('avatars')
export class AvatarsController {
  constructor(
    @Inject(appConfig.KEY)
    private readonly config: ConfigType<typeof appConfig>,
  ) {}

  // Public: an <img> can not renew an expired session like api() does
  @Public()
  @Get(':name')
  show(@Param('name') name: string, @Res() res: Response): void {
    res.sendFile(name, { root: this.config.avatarsDir });
  }
}
