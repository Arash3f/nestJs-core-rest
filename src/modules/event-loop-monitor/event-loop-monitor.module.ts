import { Module } from "@nestjs/common"
import { APP_INTERCEPTOR } from "@nestjs/core"
import { EnvConfigModule } from "@src/modules/config/env-config.module.js"
import { EventLoopMonitorService } from "@src/modules/event-loop-monitor/event-loop-monitor.service.js"
import { InFlightRequestsInterceptor } from "@src/modules/event-loop-monitor/in-flight-requests.interceptor.js"
import { InFlightRequestsRegistry } from "@src/modules/event-loop-monitor/in-flight-requests.registry.js"

/**
 * Watchdog for a blocked Node event loop: tracks running HTTP requests (global interceptor) and
 * logs an error naming them whenever the loop stalls. No routes.
 */
@Module({
  imports: [EnvConfigModule],
  providers: [
    InFlightRequestsRegistry,
    EventLoopMonitorService,
    { provide: APP_INTERCEPTOR, useClass: InFlightRequestsInterceptor },
  ],
})
export class EventLoopMonitorModule {}
