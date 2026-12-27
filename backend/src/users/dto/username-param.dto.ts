import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';

export class UsernameParamDto {
  // Usernames are saved in lowercase, so /users/Ana and /users/ana are the same
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @Matches(/^[a-z0-9_-]{3,50}$/, { message: 'username is not valid' })
  username!: string;
}
