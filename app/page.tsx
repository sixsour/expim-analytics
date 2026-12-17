import { load } from "./actions";
import Dashboard from "./dashboard";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const expanded = (await searchParams).demo === "full";
  const { data } = await load(expanded);
  return data && <Dashboard expanded={expanded} initial={data} />;
}
