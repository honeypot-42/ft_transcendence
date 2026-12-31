import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { MaxByteLength } from '../../auth/dto/max-byte-length.decorator';
import { MaxCharacters } from './max-characters.decorator';

// An empty text is saved as null, so "no name" is always the same value
const trimToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

export class UpdateProfileDto {
  @Transform(trimToNull)
  @IsOptional()
  @MaxCharacters(50)
  @Matches(/^\P{Cc}*$/u, {
    message: 'display_name can not contain control characters',
  })
  display_name?: string | null;

  @Transform(trimToNull)
  @IsOptional()
  @MaxCharacters(500)
  @Matches(/^[\P{Cc}\r\n\t]*$/u, {
    message: 'bio can not contain control characters',
  })
  bio?: string | null;

  // Not @IsOptional: it would let null through, and the column is NOT NULL
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @ValidateIf((_dto, value) => value !== undefined)
  @IsEmail()
  @MaxLength(255)
  email?: string;

  // Only needed to change the email
  @IsOptional()
  @IsString()
  @MaxByteLength(72)
  current_password?: string | null;
}
