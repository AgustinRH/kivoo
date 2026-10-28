import { Badge } from "@/components/ui/badge";
import { BOOKING_STATUS_LABEL, DEPOSIT_STATUS_LABEL } from "@/lib/format";
import type { BookingStatusName, DepositStatusName } from "@/lib/types";

export function BookingStatusBadge({ status }: { status: BookingStatusName }) {
  return <Badge variant={status === "CONFIRMED" ? "default" : "outline"}>{BOOKING_STATUS_LABEL[status]}</Badge>;
}

export function DepositStatusBadge({ status }: { status: DepositStatusName }) {
  const variant = status === "FAILED" ? "destructive" : status === "PAID" ? "default" : "secondary";
  return <Badge variant={variant}>{DEPOSIT_STATUS_LABEL[status]}</Badge>;
}
