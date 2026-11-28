import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { MAX_PAGE_SIZE, MIN_PAGE_SIZE, DEFAULT_PAGE_SIZE, MIN_PAGE, NO_RECORDS_LIMIT } from 'common/common.constants';
import { ApiProperty, ApiSchema } from '@nestjs/swagger';
import { IsBooleanValue } from 'common/decorators/validator-is-boolean.decorator';
import { ConflictsWith } from 'common/decorators/validator-conflicts-with.decorator';
import { PaginationResponseDto } from './pagination-response.dto';

@ApiSchema({
    name: 'Common.Pagination',
    description: 'DTO used to fetch a specific page of the existing records, or all of them at once',
})
export class PaginationDto {
    @IsOptional()
    @IsInt()
    @Min(MIN_PAGE)
    @ConflictsWith('all')
    @ApiProperty({
        required: false,
        description: 'The page number. Cannot be combined with `all`',
        default: MIN_PAGE,
        minimum: MIN_PAGE,
    })
    page?: number;

    @IsOptional()
    @IsInt()
    @Min(MIN_PAGE_SIZE)
    @Max(MAX_PAGE_SIZE)
    @ConflictsWith('all')
    @ApiProperty({
        required: false,
        description: 'The amount of records displayed per page. Cannot be combined with `all`',
        default: DEFAULT_PAGE_SIZE,
        minimum: MIN_PAGE,
    })
    pageSize?: number;

    @IsBooleanValue()
    @ApiProperty({
        required: false,
        description:
            'Return all the records matching the criteria as a single page, sized to the amount of records. ' +
            'Cannot be combined with `page` and `pageSize`',
        default: false,
    })
    all: boolean;

    /**
     * `page` and `pageSize` are kept as provided (unset when omitted), so that a conflict with `all` can be told apart
     * from a default value. Use {@link skipRecords}, {@link limitRecords} and {@link toResponse} instead of reading them.
     */
    constructor({ page, pageSize, all }: Partial<PaginationDto> = {}) {
        this.page = page;
        this.pageSize = pageSize;
        this.all = all ?? false;
    }

    /**
     * The amount of records to skip to reach the requested page, none when all the records are requested
     */
    get skipRecords(): number {
        return this.all ? 0 : (this.currentPage - 1) * this.limitRecords;
    }

    /**
     * The amount of records to fetch for the requested page, {@link NO_RECORDS_LIMIT} when all the records are requested
     */
    get limitRecords(): number {
        return this.all ? NO_RECORDS_LIMIT : (this.pageSize ?? DEFAULT_PAGE_SIZE);
    }

    /**
     * Wraps the records fetched with {@link skipRecords} and {@link limitRecords} into the requested page.
     * When all the records are requested, they make up a single page sized to their amount and `totalItems` is ignored.
     *
     * @param items the records of the requested page
     * @param totalItems the amount of records across all pages. When omitted, `items` are treated as all the records and sliced
     */
    toResponse<T>(items: Array<T>, totalItems?: number): PaginationResponseDto<T> {
        if (this.all) {
            return new PaginationResponseDto(items, MIN_PAGE, items.length, items.length);
        }
        return new PaginationResponseDto(items, this.currentPage, this.limitRecords, totalItems);
    }

    private get currentPage(): number {
        return this.page ?? MIN_PAGE;
    }
}
