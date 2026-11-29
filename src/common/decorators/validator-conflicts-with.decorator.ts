import { buildMessage, ValidateBy } from 'class-validator';
import type { ValidationOptions } from 'class-validator';

/**
 * Rejects the decorated property when it is provided together with a truthy `property`,
 * e.g. a flag that makes the decorated property meaningless. Leaving the decorated property out always passes.
 */
export const ConflictsWith = <T extends object>(property: Extract<keyof T, string>, validationOptions?: ValidationOptions) => {
    return ValidateBy(
        {
            name: 'conflictsWith',
            constraints: [property],
            validator: {
                validate: (value, args) => value === undefined || !(args.object as T)[property],
                defaultMessage: buildMessage(
                    eachPrefix => `${eachPrefix}$property cannot be combined with $constraint1`,
                    validationOptions,
                ),
            },
        },
        validationOptions,
    );
};
