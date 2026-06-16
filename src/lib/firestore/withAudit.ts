import "server-only";
import { writeAudit } from "./audit";

export async function withAudit<T>(
  actor: { uid: string; email?: string },
  action: string,
  targetType: string,
  targetUid: string,
  before: any,
  after: any,
  mutation: () => Promise<T>
): Promise<T> {
  // Execute the mutation
  const result = await mutation();

  // Log it
  await writeAudit({
    actorUid: actor.uid,
    actorEmail: actor.email || "unknown",
    action,
    targetType,
    targetUid,
    before,
    after,
  });

  return result;
}
