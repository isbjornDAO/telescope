import type { Metadata } from "next";
import { AdminWrapper } from "@/components/admin/AdminWrapper";
import { Partners } from "@/components/admin/partners";

export const metadata: Metadata = { title: "Organisations" };

/** Which organisations agreed to be public here. The API checks who is asking; this page only shows what it sends. */
export default function OrganisationsPage() {
  return (
    <AdminWrapper>
      <h1 className="page-title">Organisations</h1>
      <Partners />
    </AdminWrapper>
  );
}
