import { validate } from 'class-validator';
import { ConflictsWith } from './validator-conflicts-with.decorator';

class TestDto {
    @ConflictsWith<TestDto>('flag')
    value?: number;

    flag?: boolean;

    constructor(init: Partial<TestDto>) {
        Object.assign(this, init);
    }
}

describe('ConflictsWith', () => {
    it('should pass when the decorated property is provided while the other property is falsy', async () => {
        const errors = await validate(new TestDto({ value: 1, flag: false }));

        expect(errors).toHaveLength(0);
    });

    it('should pass when the decorated property is provided while the other property is missing', async () => {
        const errors = await validate(new TestDto({ value: 1 }));

        expect(errors).toHaveLength(0);
    });

    it('should pass when the decorated property is omitted while the other property is truthy', async () => {
        const errors = await validate(new TestDto({ flag: true }));

        expect(errors).toHaveLength(0);
    });

    it('should fail when the decorated property is provided together with a truthy other property', async () => {
        const errors = await validate(new TestDto({ value: 1, flag: true }));

        expect(errors).toHaveLength(1);
        expect(errors[0].property).toBe('value');
        expect(errors[0].constraints).toEqual({ conflictsWith: 'value cannot be combined with flag' });
    });

    it('should treat a falsy provided value as provided', async () => {
        const errors = await validate(new TestDto({ value: 0, flag: true }));

        expect(errors).toHaveLength(1);
    });

    it('should only accept a property of the given type', () => {
        class WrongPropertyDto {
            // @ts-expect-error 'missing' is not a property of WrongPropertyDto
            @ConflictsWith<WrongPropertyDto>('missing')
            value?: number;
        }

        expect(WrongPropertyDto).toBeDefined();
    });

    it('should use a custom message when provided', async () => {
        class CustomMessageDto {
            @ConflictsWith<CustomMessageDto>('flag', { message: 'custom message' })
            value = 1;

            flag = true;
        }

        const errors = await validate(new CustomMessageDto());

        expect(errors[0].constraints).toEqual({ conflictsWith: 'custom message' });
    });
});
