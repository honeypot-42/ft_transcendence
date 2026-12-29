import { ValidateBy, ValidationOptions } from 'class-validator';

// @MaxLength counts characters, but bcrypt only uses the first 72 bytes
// ('ñ' is 2 bytes in UTF-8, an emoji is 4)
export function MaxByteLength(
  max: number,
  options?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxByteLength',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
        defaultMessage: () => `$property must be at most ${max} bytes`,
      },
    },
    options,
  );
}
