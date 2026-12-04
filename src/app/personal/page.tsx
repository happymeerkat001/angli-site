import { CalendarDays, Lightbulb, Newspaper, Plane, Ship, TrendingUp } from "lucide-react";
import { getCalendarAgenda } from "@/lib/dashboard/calendar";
import { readCruiseState } from "@/lib/dashboard/cruise-store";
import { readFlightState } from "@/lib/dashboard/flight-store";
import { readNewsState } from "@/lib/dashboard/news-store";
import { readSchedulePhotoState } from "@/lib/dashboard/schedule-photo-store";
import { readStockState } from "@/lib/dashboard/stock-store";
import { cruiseLines, cruiseSearch, cruiseWindows, fareSearch, schoolBreaks, serpApiRenewalDay } from "@/lib/dashboard/config";
import { isWithinLookaheadWindow, nearestUpcomingWindow, nextSerpApiReset, subtractMonths } from "@/lib/dashboard/flex-dates";
import { WeekGrid } from "@/components/WeekGrid";
import { RefreshButton } from "@/components/RefreshButton";
import { RandomInsightCard } from "@/components/RandomInsightCard";
import { SchedulePhotoCard } from "@/components/SchedulePhotoCard";
import { SeasonSelect } from "@/components/SeasonSelect";
import insights from "@/lib/dashboard/insights.generated.json";
import type { InsightEntry } from "@/lib/dashboard/types";
import { refreshCruises, refreshFlights, refreshNews, refreshStockAnalysis, setAnywhereSeason, setCruiseSeason } from "./actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Personal",
  robots: { index: false, follow: false },
};

function durationLabel(durationMinutes: number) {
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

const googleFlightsUrl = "https://www.google.com/travel/flights";

async function readOptionalCache<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    console.warn(`Personal dashboard cache unavailable: ${read.name}`);
    return null;
  }
}

export default async function PersonalPage() {
  const now = new Date();
  const summerStartLooking = subtractMonths(fareSearch.departureDate, 8);
  const summerInWindow = isWithinLookaheadWindow(now, fareSearch.departureDate, 8);
  const [agenda, flightState, cruiseState, schedulePhotoState, newsState, stockState] = await Promise.all([
    getCalendarAgenda(),
    readOptionalCache(readFlightState),
    readOptionalCache(readCruiseState),
    readOptionalCache(readSchedulePhotoState),
    readOptionalCache(readNewsState),
    readOptionalCache(readStockState),
  ]);
  const flights = flightState?.flights ?? [];
  const anywhere = flightState?.anywhere ?? { status: "error" as const, message: "Flight data not loaded yet — press Refresh flights" };
  const currentSeason = flightState?.anywhereSeasonLabel ?? nearestUpcomingWindow(now, schoolBreaks).label;
  const cruiseSeasonLabels = cruiseWindows.map(({ label }) => label);
  const currentCruiseSeason = cruiseState?.seasonLabel && cruiseSeasonLabels.includes(cruiseState.seasonLabel)
    ? cruiseState.seasonLabel
    : nearestUpcomingWindow(now, cruiseWindows).label;
  const selectedCruiseWindow = cruiseState?.windows.status === "ok"
    ? cruiseState.windows.value.find((group) => group.windowLabel === currentCruiseSeason) ?? null
    : null;
  const headlines = newsState?.headlines ?? [];
  const stock = stockState?.snapshot ?? { status: "error" as const, message: "Not yet loaded — press Refresh analysis" };
  const stockHeadlines = stockState?.headlines ?? { status: "error" as const, message: "Not yet loaded — press Refresh analysis" };
  const stockAnalysis = stockState?.analysis ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      <section>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Personal</p>
        <h1 className="mt-3 font-serif text-5xl font-semibold tracking-tight text-ink">Personal dashboard</h1>
        <a
          href="https://weekly-family-planner.mr-angli.chatgpt.site"
          rel="noreferrer"
          className="mt-6 inline-flex items-center gap-3 rounded-full border border-line bg-card px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <CalendarDays className="h-4 w-4 text-accent" aria-hidden="true" />
          Weekly Family Planner
          <span className="text-xs font-normal text-muted">Sign-in required</span>
        </a>
      </section>

      <section className="rounded-[2rem] border border-line bg-card p-7 shadow-sm shadow-ink/5" aria-labelledby="calendar-heading">
        <div className="flex items-center gap-3">
          <CalendarDays className="text-accent" aria-hidden="true" />
          <h2 id="calendar-heading" className="font-serif text-2xl font-semibold text-ink">Next 7 Days</h2>
        </div>
        {agenda.status === "ok" ? <WeekGrid events={agenda.value} /> : <p className="mt-6 text-sm text-muted">{agenda.message}.</p>}
      </section>

      <SchedulePhotoCard state={schedulePhotoState} />

      <section className="rounded-[2rem] border border-line bg-card p-7 shadow-sm shadow-ink/5" aria-labelledby="insight-heading">
        <div className="mb-4 flex items-center gap-3"><Lightbulb className="text-accent" aria-hidden="true" /><h2 id="insight-heading" className="font-serif text-2xl font-semibold text-ink">Insight reminder</h2></div>
        <RandomInsightCard insights={insights as InsightEntry[]} />
      </section>

      <section aria-labelledby="news-heading">
        <form action={refreshNews} className="mb-4"><RefreshButton label="Refresh headlines" /></form>
        <div className="mb-6 flex items-center gap-3">
          <Newspaper className="text-accent" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Daily briefing</p>
            <h2 id="news-heading" className="mt-1 font-serif text-3xl font-semibold text-ink">Mixed headlines</h2>
          </div>
        </div>
        <section className="rounded-[2rem] border border-line bg-card p-6 shadow-sm shadow-ink/5">
          {headlines.length > 0 ? (
            <ul className="grid gap-x-8 divide-y divide-line md:grid-cols-2 md:divide-y-0">
              {headlines.map((item) => (
                <li key={item.id} className="py-4 first:pt-0 md:border-b md:border-line md:[&:nth-child(2)]:pt-0">
                  <a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium leading-5 text-ink hover:text-accent">
                    {item.title}
                    <span className="mt-1 block text-xs font-normal text-muted">{item.publisher}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">{newsState ? "News temporarily unavailable." : "Not yet loaded — press Refresh headlines."}</p>}
        </section>
      </section>

      <section aria-labelledby="stock-heading">
        <form action={refreshStockAnalysis} className="mb-4"><RefreshButton label="Refresh analysis" /></form>
        <div className="mb-6 flex items-center gap-3">
          <TrendingUp className="text-accent" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Position overview</p>
            <h2 id="stock-heading" className="mt-1 font-serif text-3xl font-semibold text-ink">NVIDIA (NVDA)</h2>
          </div>
        </div>
        <section className="rounded-[2rem] border border-line bg-card p-6 shadow-sm shadow-ink/5">
          {stock.status === "ok" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="text-sm text-muted">Live price</p><p className="mt-1 font-serif text-3xl font-semibold text-ink">${stock.value.price.toLocaleString()}</p><p className={`mt-1 text-sm ${stock.value.dayChange >= 0 ? "text-emerald-700" : "text-red-700"}`}>{stock.value.dayChange >= 0 ? "+" : ""}{stock.value.dayChange.toFixed(2)} ({stock.value.dayChangePercent.toFixed(2)}%)</p></div>
              <div><p className="text-sm text-muted">Position value</p><p className="mt-1 font-serif text-3xl font-semibold text-ink">${stock.value.positionValue.toLocaleString()}</p></div>
              <div><p className="text-sm text-muted">Unrealized P/L</p><p className={`mt-1 font-serif text-3xl font-semibold ${stock.value.unrealizedPL >= 0 ? "text-emerald-700" : "text-red-700"}`}>{stock.value.unrealizedPL >= 0 ? "+" : "−"}${Math.abs(stock.value.unrealizedPL).toLocaleString()}</p></div>
              <div><p className="text-sm text-muted">Suggested limit sell</p><p className="mt-1 font-serif text-3xl font-semibold text-ink">{stockAnalysis?.status === "ok" ? `$${stockAnalysis.value.limitSellPrice.toLocaleString()}` : "Unavailable"}</p></div>
            </div>
          ) : <p className="text-sm text-muted">{stock.message}.</p>}
          {stockAnalysis?.status === "ok" ? <p className="mt-6 text-sm leading-6 text-muted">{stockAnalysis.value.analysis}<span className="mt-2 block text-xs">AI-generated analysis — not financial advice.</span></p> : <p className="mt-6 text-sm text-muted">Analysis unavailable.</p>}
          {stockAnalysis?.status === "ok" ? <p className="mt-2 text-xs text-muted">Last refreshed: {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago" }).format(new Date(stockAnalysis.value.fetchedAt))}</p> : null}
          {stockHeadlines.status === "ok" ? (
            <ul className="mt-6 grid gap-x-8 divide-y divide-line md:grid-cols-2 md:divide-y-0">{stockHeadlines.value.map((item) => <li key={item.id} className="py-3"><a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink hover:text-accent">{item.title}<span className="mt-1 block text-xs font-normal text-muted">{item.publisher}</span></a></li>)}</ul>
          ) : <p className="mt-6 text-sm text-muted">Stock news unavailable.</p>}
        </section>
      </section>

      <section aria-labelledby="fares-heading">
        <form action={refreshFlights} className="mb-4"><RefreshButton label="Refresh flights" /></form>
        <p className="mb-4 text-sm text-muted">Last refreshed: {flightState ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago" }).format(new Date(flightState.fetchedAt)) : "Not yet refreshed"}</p>
        <p className="mb-4 text-sm text-muted">
          Prices below can be stale.{" "}
          <a href={googleFlightsUrl} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
            Check Google Flights for live prices
          </a>
          . Fares tend to be lowest 1–4 months out for domestic hops and 2–8 months out for international routes; prices usually climb fast inside the last 2–3 weeks.
        </p>
        <div className="mb-6 flex items-center gap-3">
          <Plane className="text-accent" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Round trip · Economy · 1 adult</p>
            <h2 id="fares-heading" className="mt-1 font-serif text-3xl font-semibold text-ink">International Summer Fares</h2>
            <p className={summerInWindow ? "text-red-700" : "text-muted"}>(International {summerStartLooking})</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {flights.map((flight) => (
            <section key={flight.destination} className="rounded-[2rem] border border-line bg-card p-6 shadow-sm shadow-ink/5">
              <p className="text-sm font-semibold text-accent">{flight.origin} → {flight.destination}</p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-ink">{flight.label}</h3>
              {flight.status === "available" ? (
                <>
                  <p className="mt-5 font-serif text-4xl font-semibold text-ink">${flight.amount?.toLocaleString()}</p>
                  <p className="mt-2 text-sm text-muted">Cheapest {flight.stops === 0 ? "nonstop" : "one-stop"} fare, round trip</p>
                  <p className="mt-2 text-sm text-muted">{flight.departureDate} – {flight.returnDate}</p>
                </>
              ) : <p className="mt-5 text-sm text-muted">Live price unavailable today.</p>}
            </section>
          ))}
        </div>
      </section>

      <SeasonSelect action={setAnywhereSeason} seasons={schoolBreaks.map(({ label }) => label)} currentSeason={currentSeason} />
      <section aria-labelledby="anywhere-heading">
        <div className="mb-6 flex items-center gap-3">
          <Plane className="text-accent" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Round trip · Economy · 1 adult</p>
            <h2 id="anywhere-heading" className="mt-1 font-serif text-3xl font-semibold text-ink">Cheapest flights anywhere (≤6h)</h2>
          </div>
        </div>
        <section className="rounded-[2rem] border border-line bg-card p-6 shadow-sm shadow-ink/5">
          {anywhere.status === "ok" ? (
            anywhere.value.length > 0 ? (
              <div className="space-y-8">
                {anywhere.value.map((group) => (
                  <section key={group.windowLabel}>
                    <h3 className={`font-serif text-2xl font-semibold ${group.windowLabel === "Summer Break" && isWithinLookaheadWindow(now, group.departureDate, 4) ? "text-red-700" : "text-ink"}`}>{group.windowLabel === "Summer Break" ? "Domestic Summer Break" : group.windowLabel}: {group.departureDate} – {group.returnDate} (start looking {subtractMonths(group.departureDate, 4)})</h3>
                    {group.options.length > 0 ? (
                      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                        {group.options.map((flight) => (
                          <section key={`${flight.airportCode}-${flight.departureDate}-${flight.returnDate}`} className="rounded-[1.5rem] border border-line p-5">
                            <p className="text-sm font-semibold text-accent">{flight.airportCode}</p>
                            <h4 className="mt-2 font-serif text-xl font-semibold text-ink">{flight.destination}</h4>
                            <p className="mt-5 font-serif text-3xl font-semibold text-ink">${flight.amount.toLocaleString()} round trip</p>
                            <p className="mt-2 text-sm text-muted">{durationLabel(flight.durationMinutes)} flight time · {flight.stops === 0 ? "nonstop" : `${flight.stops} stop${flight.stops === 1 ? "" : "s"}`}</p>
                            <p className="mt-2 text-sm text-muted">{flight.departureDate} – {flight.returnDate}</p>
                          </section>
                        ))}
                      </div>
                    ) : <p className="mt-4 text-sm text-muted">No nearby flights found for this break.</p>}
                  </section>
                ))}
              </div>
            ) : <p className="text-sm text-muted">No nearby flights found for the school breaks.</p>
          ) : <p className="text-sm text-muted">{anywhere.message}. SerpApi resets {nextSerpApiReset(now, serpApiRenewalDay)}.</p>}
        </section>
      </section>

      <section aria-labelledby="cruises-heading">
        <form action={refreshCruises} className="mb-4"><RefreshButton label="Refresh cruises" /></form>
        <SeasonSelect action={setCruiseSeason} currentSeason={currentCruiseSeason} label="Cruise season" pendingLabel="Switching…" seasons={cruiseSeasonLabels} />
        <p className="mb-4 text-sm text-muted">Last refreshed: {cruiseState?.fetchedAt ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago" }).format(new Date(cruiseState.fetchedAt)) : "Not yet refreshed"}</p>
        <p className="mb-4 text-sm text-muted">
          Galveston round trips from {cruiseLines.join(", ")}, one season at a time. Refresh loads every season in one search; the menu only changes which season is on screen. School-break seasons use the same dates as the flights, and a sailing can start or end up to {cruiseSearch.flexDays} days outside the break. From late summer 2027 through winter 2028-29, any round trip that departs in that season is included. Cash is the cheapest available cabin, per person, for two guests. Points are that same cash fare at {cruiseSearch.pointsCentsPerPoint}¢ per point. If one cruise line is unavailable, the others still show.
        </p>
        <div className="mb-6 flex items-center gap-3">
          <Ship className="text-accent" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">Round trip · Galveston · per person</p>
            <h2 id="cruises-heading" className="mt-1 font-serif text-3xl font-semibold text-ink">Galveston cruises</h2>
          </div>
        </div>
        <section className="rounded-[2rem] border border-line bg-card p-6 shadow-sm shadow-ink/5">
          {cruiseState?.windows.status === "ok" ? (
            selectedCruiseWindow ? (
              <section>
                <h3 className="font-serif text-2xl font-semibold text-ink">{selectedCruiseWindow.windowLabel}: {selectedCruiseWindow.departureDate} – {selectedCruiseWindow.returnDate}</h3>
                {selectedCruiseWindow.offers.length > 0 ? (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {selectedCruiseWindow.offers.map((cruise) => (
                      <a key={`${selectedCruiseWindow.windowLabel}-${cruise.id}`} href={cruise.url} target="_blank" rel="noreferrer" className="rounded-[1.5rem] border border-line p-5 hover:border-accent">
                        <p className="text-sm font-semibold text-accent">{cruise.line} · {cruise.departurePort}</p>
                        <h4 className="mt-2 font-serif text-xl font-semibold text-ink">{cruise.title}</h4>
                        <p className="mt-2 text-sm text-muted">{cruise.ship} · {cruise.nights}-day</p>
                        <p className="mt-5 font-serif text-3xl font-semibold text-ink">${cruise.cashAmount.toLocaleString()} cash</p>
                        <p className="mt-2 font-serif text-2xl font-semibold text-ink">{cruise.points.toLocaleString()} points</p>
                        <p className="mt-2 text-sm text-muted">{cruise.departureDate} – {cruise.returnDate}</p>
                      </a>
                    ))}
                  </div>
                ) : <p className="mt-4 text-sm text-muted">No Galveston cruises fit this season.</p>}
              </section>
            ) : <p className="text-sm text-muted">Refresh cruises to load this season.</p>
          ) : <p className="text-sm text-muted">{cruiseState?.windows.status === "error" ? `${cruiseState.windows.message}.` : "Not yet loaded — press Refresh cruises."}</p>}
        </section>
      </section>


    </div>
  );
}
