import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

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
  @MaxLength(72)
  password!: string;
}
