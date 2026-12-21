"use client";

import { useParams } from "next/navigation";
import InvoiceEditor from "../../../components/InvoiceEditor";

export default function InvoicePage() {
  const { id } = useParams();
  return <InvoiceEditor id={id} />;
}
