import { IsOptional, IsString, IsArray, IsNumber, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CancelBookingDto {
  @ApiPropertyOptional({ example: 'Guest requested partial cancellation' })
  @IsString()
  @IsOptional()
  reason?: string;

  @ApiPropertyOptional({ example: ['booking-uuid-1', 'booking-uuid-2'], type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  bookingIds?: string[];

  @ApiPropertyOptional({ example: 4, description: 'Number of reserved rooms to cancel from a group' })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @IsOptional()
  cancelCount?: number;
}
