import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MaxByteLength } from './max-byte-length.decorator';

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @Length(3, 50)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'username can only contain letters, numbers, _ and -',
  })
  username!: string;

  // Lowercase so Ana@X.com and ana@x.com are the same account
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  // bcrypt only uses the first 72 bytes, so longer passwords are rejected
  @IsString()
  @MinLength(10)
  @MaxByteLength(72)
  password!: string;
}
