import { notFound } from "next/navigation";
import AppDetailsClient from "./app-details-client";
export default async function AppDetailsPage({params}:{params:Promise<{slug:string}>}) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  return <AppDetailsClient slug={slug} />;
}