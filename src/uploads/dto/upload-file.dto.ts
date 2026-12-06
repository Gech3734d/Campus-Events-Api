import { IsInt, Max, Min } from 'class-validator';

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export class UploadFileDto {
  @IsInt()
  @Min(1)
  @Max(MAX_FILE_SIZE)
  size: number;
}