
import { CreateOrderView } from "@/features/admin/views/create-order-view";

export const metadata = { title: "Create Order" };
export const instant = false;

export default function NewAdminOrderPage() {
  return <CreateOrderView />;
}
