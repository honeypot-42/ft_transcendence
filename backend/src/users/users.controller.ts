import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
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
}
