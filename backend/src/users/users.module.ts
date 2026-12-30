import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvatarsController } from './avatars.controller';
import { AvatarsService } from './avatars.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController, AvatarsController],
  providers: [UsersService, AvatarsService],
  exports: [UsersService],
})
export class UsersModule {}
