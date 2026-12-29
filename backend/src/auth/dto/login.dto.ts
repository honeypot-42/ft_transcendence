import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { MaxByteLength } from './max-byte-length.decorator';

export class LoginDto {
  // Same normalization as RegisterDto, or the user would not be found
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email!: string;

  // No @MinLength here: the login must not reveal the password rules
  @IsString()
  @IsNotEmpty()
  @MaxByteLength(72)
  password!: string;
}
