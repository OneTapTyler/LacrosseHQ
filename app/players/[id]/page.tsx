import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CareerProfile from "../CareerProfile";

type P = Promise<{ id: string }>;
type SP = Promise<{ league?: string; log?: string }>;

export const metadata: Metadata = { title: "Player | Lacrosse HQ" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Player({ params, searchParams }: { params: P; searchParams: SP }) {
  const [{ id }, { league, log }] = await Promise.all([params, searchParams]);
  // A number is a roster spot (player without a Lacrosse HQ account yet); a UUID is an account
  if (/^\d+$/.test(id)) return <CareerProfile spotId={Number(id)} leagueFilter={league} fullLog={log === "all"} basePath={`/players/${id}`} />;
  if (UUID.test(id)) return <CareerProfile profileId={id} leagueFilter={league} fullLog={log === "all"} basePath={`/players/${id}`} />;
  notFound();
}

export default function PlayerPage({ params, searchParams }: { params: P; searchParams: SP }) {
  return <Suspense fallback={<div className="h-96 bg-night" />}><Player params={params} searchParams={searchParams} /></Suspense>;
}
