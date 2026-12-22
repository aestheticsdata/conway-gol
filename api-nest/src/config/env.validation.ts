import { plainToInstance } from "class-transformer";
import { IsBooleanString, IsNumberString, IsOptional, IsString, ValidationError, validateSync } from "class-validator";

class EnvironmentVariables {
  @IsNumberString()
  PORT: string;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  CATALOG_DIR: string;

  @IsString()
  SESSION_SECRET: string;

  @IsOptional()
  @IsBooleanString()
  OPENAPI_ENABLED?: string;
}

export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance<EnvironmentVariables, Record<string, unknown>>(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors: ValidationError[] = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(`Config validation error: ${errors.toString()}`);
  }

  return validatedConfig;
}
