import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsernameParamDto } from './dto/username-param.dto';
import { User, UserRole } from './entities/user.entity';
import { UsersService } from './users.service';

type OwnProfile = {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
};

type PublicProfile = {
  username: string;
  role: UserRole;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: Date;
};

// Field by field: returning the whole User could leak private columns
const toOwnProfile = (user: User): OwnProfile => ({
  id: user.id,
  username: user.username,
  email: user.email,
  role: user.role,
  display_name: user.displayName,
  bio: user.bio,
  avatar_url: user.avatarUrl,
});

// What any other user can see: never the email
const toPublicProfile = (user: User): PublicProfile => ({
  username: user.username,
  role: user.role,
  display_name: user.displayName,
  bio: user.bio,
  avatar_url: user.avatarUrl,
  created_at: user.createdAt,
});

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: User): OwnProfile {
    return toOwnProfile(user);
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ): Promise<OwnProfile> {
    const updated = await this.usersService.updateProfile(
      user,
      { displayName: dto.display_name, bio: dto.bio, email: dto.email },
      dto.current_password,
    );
    return toOwnProfile(updated);
  }

  @Get(':username')
  async profile(
    @Param() { username }: UsernameParamDto,
  ): Promise<PublicProfile> {
    const user = await this.usersService.findByUsername(username);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return toPublicProfile(user);
  }
}
