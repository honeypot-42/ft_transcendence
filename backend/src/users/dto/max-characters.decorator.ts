import { ValidateBy, ValidationOptions } from 'class-validator';

// Counts like varchar(n): @MaxLength ignores part of emojis such as '❤️'
export function MaxCharacters(
  max: number,
  options?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxCharacters',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && [...value].length <= max,
        defaultMessage: () => `$property must be at most ${max} characters`,
      },
    },
    options,
  );
}
