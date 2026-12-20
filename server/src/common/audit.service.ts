import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: {
    actorId?: string | null;
    actorRole?: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          actor_id: entry.actorId ?? null,
          actor_role: entry.actorRole || 'SYSTEM',
          action: entry.action,
          target_type: entry.targetType,
          target_id: entry.targetId ?? null,
          metadata_json: JSON.stringify(entry.metadata || {}),
          ip_address: entry.ipAddress ?? null,
        },
      });
    } catch (err) {
      // Never crash primary business flow if audit insert fails, but log structured warning
      console.error(JSON.stringify({ level: 'error', event: 'AUDIT_LOG_WRITE_FAILED', error: String(err) }));
    }
  }
}
