import { HealthStatusDto } from "@health/dto/health-status.dto";
import { HealthService } from "@health/health.service";
import { Controller, Get } from "@nestjs/common";
import { ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import { OPENAPI_TAG } from "../openapi/openApiConstants";

@ApiTags(OPENAPI_TAG.health)
@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  /** Whether the API is up and reaches its database. */
  @Get()
  @ApiServiceUnavailableResponse({ description: "The database does not answer" })
  check(): Promise<HealthStatusDto> {
    return this.healthService.check();
  }
}
