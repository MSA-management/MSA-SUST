import type { ReviewItem } from "@/lib/events";
import { Badge } from "@/components/ui/badge";

/** Where an event stands in the approval flow. */
export function ReviewBadge({ item }: { item: ReviewItem }) {
  if (item.status === "rejected") {
    return (
      <Badge variant="destructive" className="shrink-0 rounded-full">
        Not approved
      </Badge>
    );
  }
  if (item.status === "pending") {
    return <Badge className="shrink-0 rounded-full">Awaiting approval</Badge>;
  }
  return (
    <Badge variant="secondary" className="shrink-0 rounded-full">
      Edit waiting
    </Badge>
  );
}
