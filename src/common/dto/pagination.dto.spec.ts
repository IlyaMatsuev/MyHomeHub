import { plainToInstance } from 'class-transformer';
import { IsOptional, IsString, validate, ValidationError } from 'class-validator';
import { DEFAULT_PAGE_SIZE, MIN_PAGE, NO_RECORDS_LIMIT } from 'common/common.constants';
import { PaginationDto } from './pagination.dto';
import { PaginationResponseDto } from './pagination-response.dto';

class FilteredPaginationDto extends PaginationDto {
    @IsOptional()
    @IsString()
    term?: string;
}

/**
 * Mirrors the global ValidationPipe setup from main.ts, where query params arrive as strings
 */
const transformAndValidate = async <T extends PaginationDto>(
    type: new () => T,
    query: Record<string, string>,
): Promise<{ dto: T; errors: Array<ValidationError> }> => {
    const dto = plainToInstance(type, query, { enableImplicitConversion: true });
    return { dto, errors: await validate(dto) };
};

describe('PaginationDto', () => {
    describe('constructor', () => {
        it('should not request all records and leave page/pageSize unset by default', () => {
            const dto = new PaginationDto();

            expect(dto.all).toBe(false);
            expect(dto.page).toBeUndefined();
            expect(dto.pageSize).toBeUndefined();
        });

        it('should keep the provided options', () => {
            const dto = new PaginationDto({ page: 2, pageSize: 10, all: true });

            expect(dto.page).toBe(2);
            expect(dto.pageSize).toBe(10);
            expect(dto.all).toBe(true);
        });
    });

    describe('skipRecords/limitRecords', () => {
        it('should target the first page of the default size when page/pageSize are omitted', () => {
            const dto = new PaginationDto();

            expect(dto.skipRecords).toBe(0);
            expect(dto.limitRecords).toBe(DEFAULT_PAGE_SIZE);
        });

        it('should target the requested page', () => {
            const dto = new PaginationDto({ page: 3, pageSize: 10 });

            expect(dto.skipRecords).toBe(20);
            expect(dto.limitRecords).toBe(10);
        });

        it('should apply the default page size when only the page is provided', () => {
            const dto = new PaginationDto({ page: 2 });

            expect(dto.skipRecords).toBe(DEFAULT_PAGE_SIZE);
            expect(dto.limitRecords).toBe(DEFAULT_PAGE_SIZE);
        });

        it('should skip nothing and lift the limit when all records are requested', () => {
            const dto = new PaginationDto({ all: true });

            expect(dto.skipRecords).toBe(0);
            expect(dto.limitRecords).toBe(NO_RECORDS_LIMIT);
        });
    });

    describe('toResponse', () => {
        it('should wrap the items into the requested page using the provided totalItems', () => {
            const items = [{ id: 1 }, { id: 2 }];

            const result = new PaginationDto({ page: 2, pageSize: 2 }).toResponse(items, 12);

            expect(result).toBeInstanceOf(PaginationResponseDto);
            expect(result.items).toBe(items);
            expect(result.page).toBe(2);
            expect(result.pageSize).toBe(2);
            expect(result.totalItems).toBe(12);
            expect(result.totalPages).toBe(6);
        });

        it('should fall back to the first page of the default size when page/pageSize are omitted', () => {
            const result = new PaginationDto().toResponse([], 12);

            expect(result.page).toBe(MIN_PAGE);
            expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE);
            expect(result.totalPages).toBe(3);
        });

        it('should slice the items to the requested page when totalItems is omitted', () => {
            const items = Array.from({ length: 7 }, (_, i) => ({ id: i + 1 }));

            const result = new PaginationDto({ page: 2, pageSize: 3 }).toResponse(items);

            expect(result.items).toEqual([{ id: 4 }, { id: 5 }, { id: 6 }]);
            expect(result.totalItems).toBe(7);
            expect(result.totalPages).toBe(3);
        });

        it('should return all the items as a single page sized to their amount when all records are requested', () => {
            const items = Array.from({ length: 7 }, (_, i) => ({ id: i + 1 }));

            const result = new PaginationDto({ all: true }).toResponse(items, 7);

            expect(result.items).toBe(items);
            expect(result.page).toBe(MIN_PAGE);
            expect(result.pageSize).toBe(7);
            expect(result.totalItems).toBe(7);
            expect(result.totalPages).toBe(1);
        });

        it('should count the fetched items rather than the provided totalItems when all records are requested', () => {
            const items = [{ id: 1 }, { id: 2 }];

            const result = new PaginationDto({ all: true }).toResponse(items, 3);

            expect(result.pageSize).toBe(2);
            expect(result.totalItems).toBe(2);
            expect(result.totalPages).toBe(1);
        });

        it('should not slice the items when all records are requested and totalItems is omitted', () => {
            const items = Array.from({ length: DEFAULT_PAGE_SIZE + 3 }, (_, i) => ({ id: i + 1 }));

            const result = new PaginationDto({ all: true }).toResponse(items);

            expect(result.items).toEqual(items);
            expect(result.pageSize).toBe(items.length);
            expect(result.totalPages).toBe(1);
        });

        it('should return a single empty page when all records are requested and nothing matches', () => {
            const result = new PaginationDto({ all: true }).toResponse([], 0);

            expect(result.items).toEqual([]);
            expect(result.page).toBe(MIN_PAGE);
            expect(result.pageSize).toBe(0);
            expect(result.totalItems).toBe(0);
            expect(result.totalPages).toBe(1);
        });
    });

    describe('validation', () => {
        it('should accept a query without pagination params and not request all records', async () => {
            const { dto, errors } = await transformAndValidate(PaginationDto, {});

            expect(errors).toHaveLength(0);
            expect(dto.all).toBe(false);
            expect(dto.skipRecords).toBe(0);
            expect(dto.limitRecords).toBe(DEFAULT_PAGE_SIZE);
        });

        it('should accept page and pageSize', async () => {
            const { dto, errors } = await transformAndValidate(PaginationDto, { page: '2', pageSize: '10' });

            expect(errors).toHaveLength(0);
            expect(dto.page).toBe(2);
            expect(dto.pageSize).toBe(10);
        });

        it('should accept all=true on its own', async () => {
            const { dto, errors } = await transformAndValidate(PaginationDto, { all: 'true' });

            expect(errors).toHaveLength(0);
            expect(dto.all).toBe(true);
        });

        it('should accept page and pageSize together with all=false', async () => {
            const { dto, errors } = await transformAndValidate(PaginationDto, { all: 'false', page: '2', pageSize: '10' });

            expect(errors).toHaveLength(0);
            expect(dto.all).toBe(false);
        });

        it('should reject page provided together with all=true, even when it matches the default', async () => {
            const { errors } = await transformAndValidate(PaginationDto, { all: 'true', page: String(MIN_PAGE) });

            expect(errors).toHaveLength(1);
            expect(errors[0].property).toBe('page');
            expect(errors[0].constraints).toEqual({ conflictsWith: 'page cannot be combined with all' });
        });

        it('should reject pageSize provided together with all=true', async () => {
            const { errors } = await transformAndValidate(PaginationDto, { all: 'true', pageSize: '10' });

            expect(errors).toHaveLength(1);
            expect(errors[0].property).toBe('pageSize');
            expect(errors[0].constraints).toEqual({ conflictsWith: 'pageSize cannot be combined with all' });
        });

        it('should report every pagination param provided together with all=true', async () => {
            const { errors } = await transformAndValidate(PaginationDto, { all: 'true', page: '2', pageSize: '10' });

            expect(errors.map(e => e.property).sort()).toEqual(['page', 'pageSize']);
        });

        it('should still validate the page range', async () => {
            const { errors } = await transformAndValidate(PaginationDto, { page: '0' });

            expect(errors).toHaveLength(1);
            expect(errors[0].property).toBe('page');
            expect(errors[0].constraints).toHaveProperty('min');
        });

        it('should still validate the page size range', async () => {
            const { errors } = await transformAndValidate(PaginationDto, { pageSize: '51' });

            expect(errors).toHaveLength(1);
            expect(errors[0].property).toBe('pageSize');
            expect(errors[0].constraints).toHaveProperty('max');
        });

        it('should allow filtering criteria of a derived DTO together with all=true', async () => {
            const { dto, errors } = await transformAndValidate(FilteredPaginationDto, { all: 'true', term: 'kitchen' });

            expect(errors).toHaveLength(0);
            expect(dto.all).toBe(true);
            expect(dto.term).toBe('kitchen');
        });
    });
});
